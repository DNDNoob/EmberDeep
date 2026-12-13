"""Offline two-layer Qwen LoRA for the browser inventory experiment."""
import argparse
import hashlib
import json
from pathlib import Path
import runpy
import time

import torch
import torch.nn.functional as F
from transformers import AutoModelForCausalLM, AutoTokenizer

ROOT = Path(__file__).resolve().parent
config = runpy.run_path(str(ROOT/'fabrication-train-language.py'))
encode = runpy.run_path(str(ROOT/'fabrication-part-examples.py'))['encode']
COLS = 384
BATCH = 8


@torch.no_grad()
def capture(base, directory, reviewed=None):
    tok = AutoTokenizer.from_pretrained(base,local_files_only=True)
    data = sorted(encode(tok,config['SYSTEM'],reviewed),key=lambda x: (x[2],len(x[0])))
    print('Training / validation:',sum(not v for _,_,v in data),sum(v for _,_,v in data))
    model = AutoModelForCausalLM.from_pretrained(base, local_files_only=True,torch_dtype=torch.float16,
                device_map={'':'cuda'},attn_implementation='sdpa').eval()
    net = model.model
    saved = {}
    def record(key):
        def hook(module,inputs):
            saved[key] = inputs[0]
        return hook
    lower,upper = net.layers[-2:]
    # The input to the lower projection and its original residual sum
    # are invariant. Later we only add the adapter contribution to that sum.
    lower.mlp.down_proj.register_forward_pre_hook(record('x'))
    upper.register_forward_pre_hook(record('h'))
    upper.mlp.down_proj.register_forward_pre_hook(record('z'))
    def batch(rows, skip=0):
        width = max(len(s) for s,_,_ in rows)
        ids = torch.tensor([s[skip:]+[tok.pad_token_id]*(width-len(s)) for s,_,_ in rows],device='cuda')
        idx = [(i,*item) for i,(_,labels,_) in enumerate(rows) for item in labels]
        return ids,torch.tensor(idx)
    gen = torch.Generator().manual_seed(14)
    train = [row for row in data if not row[2]]
    calib = [train[j] for j in torch.randperm(len(train),generator=gen)[:BATCH]]
    ids,idx = batch(calib)
    net(ids,use_cache=False)
    def columns(key):
        x = saved[key][idx[:,0],idx[:,1]]
        return x.float().square().mean(0).topk(COLS).indices.cpu()
    first,second = columns('x'),columns('z')
    prefix = next(i for i,col in enumerate(zip(*(s for s,_,_ in data))) if len(set(col))>1)
    cache = net(torch.tensor([data[0][0][:prefix]],device='cuda'),use_cache=True).past_key_values
    cache.batch_repeat_interleave(BATCH)
    def inputs():
        return saved['h'].cpu(),saved['x'][:,:,first].cpu()
    common = inputs()
    batches = []
    for i in range(0,len(data),BATCH):
        rows = data[i:i+BATCH]
        assert len(rows)==BATCH and rows[0][2]==rows[-1][2]
        ids,labels = batch(rows,prefix)
        net(ids,past_key_values=cache,use_cache=True)
        cache.crop(prefix)
        batches.append((*inputs(),labels,rows[0][2]))
        if i%64==0 or i+BATCH==len(data):
            print('Encoded',i+BATCH,'elapsed',round(time.monotonic()-start,1))
    torch.save((first,second,common,batches),directory/'deep.pt')


class Adapter(torch.nn.Module):
    """Learn BA only on selected columns, with the base quantizer frozen."""
    def __init__(self, w, columns, rank=16):
        super().__init__()
        self.columns = columns.cuda()
        scale = w.float().reshape(w.shape[0],-1,32).abs().amax(2)
        self.step = scale[:,self.columns//32].clamp_min(1e-6)/7
        self.codes = (w[:,self.columns].float()/self.step).round().clamp(-7,7)
        self.a = torch.nn.Parameter(torch.randn(rank,len(columns),device='cuda')*.04)
        self.b = torch.nn.Parameter(torch.zeros(len(w),rank,device='cuda'))

    def forward(self):
        raw = self.b @ self.a
        changes = ((raw/self.step).round()+self.codes).clamp(-7,7)-self.codes
        # Straight-through gradient. The forward pass uses rounded updates.
        return raw+(changes*self.step-raw).detach(), changes


def train(base, directory, epochs):
    from safetensors import safe_open
    from transformers import AutoConfig
    from transformers.models.qwen2.modeling_qwen2 import Qwen2DecoderLayer,Qwen2RotaryEmbedding
    first,second,common,batches = torch.load(directory/'deep.pt',weights_only=True)
    cfg = AutoConfig.from_pretrained(base,local_files_only=True)
    cfg._attn_implementation = 'sdpa'
    layer = Qwen2DecoderLayer(cfg,27).half()
    with safe_open(base/'model.safetensors',framework='pt') as f:
        layer.load_state_dict({k:f.get_tensor('model.layers.27.'+k) for k in layer.state_dict()})
        w = f.get_tensor('model.layers.26.mlp.down_proj.weight').half().cuda()
        norm = f.get_tensor('model.norm.weight').float().cuda()
        head = f.get_tensor('model.embed_tokens.weight').half().cuda()
    layer.cuda().eval().requires_grad_(False)
    rotary = Qwen2RotaryEmbedding(cfg).cuda()
    mlp = layer.mlp
    torch.manual_seed(42)
    adapters = [Adapter(w,first),Adapter(mlp.down_proj.weight,second)]
    parameters = [p for adapter in adapters for p in adapter.parameters()]
    optimizer = torch.optim.AdamW(parameters,lr=.0011)
    prefix_h,prefix_x = (t.cuda() for t in common)
    def forward(batch, updates=None):
        h,x,labels,_ = batch
        h = torch.cat((prefix_h.expand(len(h),-1,-1),h.cuda()),dim=1)
        row,pos,y,*avoid = labels.cuda().T
        if updates is not None:
            x = torch.cat((prefix_x.expand(len(h),-1,-1),x.cuda()),dim=1)
            h = h + F.linear(x,updates[0].half())
        # All keys up to each supervised position can change. Only the
        # supervised query states need to pass through the pointwise MLP.
        ids = torch.arange(h.shape[1],device='cuda')[None,:]
        attn,_ = layer.self_attn(layer.input_layernorm(h),position_embeddings=rotary(h,ids),
                                 attention_mask=None,is_causal=True)
        h = (h+attn)[row,pos]
        z = layer.post_attention_layernorm(h)
        x = mlp.act_fn(mlp.gate_proj(z))*mlp.up_proj(z)
        h = h+mlp.down_proj(x)
        if updates is not None:
            h = h+F.linear(x[:,adapters[1].columns],updates[1].half())
        normalized = F.rms_norm(h.float(),(h.shape[-1],),norm,eps=cfg.rms_norm_eps)
        return F.linear(normalized.half(),head).float(),y,torch.stack(avoid,dim=1)

    @torch.no_grad()
    def evaluate():
        stats = torch.zeros(4,device='cuda')
        for batch in batches:
            if not batch[-1]:
                continue
            pred,y,avoid = forward(batch,[a()[0] for a in adapters])
            choice = pred.argmax(1)
            stats[0] += F.cross_entropy(pred,y,reduction='sum')
            stats[1] += (choice==y).sum()
            stats[2] += (choice[:,None]==avoid).any(1).sum()
            stats[3] += len(y)
        ce,acc,repeat,n = stats.tolist()
        print('Validation CE',round(ce/n,4),'accuracy',round(acc/n,4),'repeat candidates',int(repeat),
              'tokens',int(n),'elapsed',round(time.monotonic()-start,1))
        return (ce+repeat)/n

    train_batches = [b for b in batches if not b[-1]]
    print('Fitting',sum(p.numel() for p in parameters),'parameters on',len(train_batches),'batches')
    best = evaluate()
    winner = None
    for epoch in range(epochs):
        for step,i in enumerate(torch.randperm(len(train_batches)).tolist(),1):
            batch = train_batches[i]
            optimizer.zero_grad()
            with torch.no_grad():
                teacher = forward(batch)[0].softmax(1)
            updates = [a()[0] for a in adapters]
            pred,y,avoid = forward(batch,updates)
            kl = F.kl_div(pred.log_softmax(1),teacher,reduction='batchmean')
            repeat = pred.softmax(1).gather(1,avoid.clamp_min(0)).masked_fill(avoid<0,0).sum(1)
            penalty = -torch.log1p(-repeat.clamp_max(.9999)).mean()
            cost = sum((d/a.step).square().mean() for d,a in zip(updates,adapters))
            loss = F.cross_entropy(pred,y)+.5*kl+2*penalty+.06*cost
            loss.backward()
            torch.nn.utils.clip_grad_norm_(parameters,1.,error_if_nonfinite=True)
            optimizer.step()
            if step%32==0:
                print('Epoch',epoch+1,'step',step,'loss',round(loss.item(),4),
                      'elapsed',round(time.monotonic()-start,1))
            if step%64==0:
                score = evaluate()
                if score<best:
                    best = score
                    with torch.no_grad():
                        winner = [dict(columns=a.columns.cpu(),A=a.a.cpu(),B=a.b.cpu(),
                                       changes=a()[1].cpu()) for a in adapters]
                    export(directory,winner)
    if winner is None:
        raise ValueError('No improvement on validation captions')


def export(directory, winner):
    import base64
    import gzip
    layers = []
    for layer,ad in enumerate(winner,26):
        changes = ad['changes']
        buf = ad['columns'].numpy().astype('<u2').tobytes()+changes.numpy().astype('i1').tobytes()
        packed = base64.b64encode(gzip.compress(buf,mtime=0)).decode('ascii')
        layers.append(dict(layer=layer,columns=len(ad['columns']),packed=packed,
                           edits=changes.count_nonzero().item()))
    torch.save(winner,directory/'adapter.pt')
    path = directory/'parts.json'
    path.write_text(json.dumps(dict(layers=layers))+'\n',encoding='ascii')
    print('Saved',path.stat().st_size,'bytes', [p['edits'] for p in layers])


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('base',type=Path)
    parser.add_argument('directory',type=Path)
    parser.add_argument('--reuse',action='store_true',help='Use deep.pt from identical inputs')
    parser.add_argument('--epochs',type=int,default=2)
    parser.add_argument('--reviewed',type=Path,help='Use reviewed.json instead of synthetic augmentation')
    args = parser.parse_args()
    start = time.monotonic()
    torch.set_num_threads(3)
    if args.epochs < 1:
        parser.error('Expected at least one epoch')
    if args.reviewed and args.reuse:
        parser.error('Use a fresh feature capture when supplying reviewed examples')
    with (args.base/'model.safetensors').open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=config['BASE']:
            raise ValueError('Expected Qwen2.5-Coder-1.5B-Instruct')
    args.directory.mkdir(parents=True,exist_ok=True)
    if not args.reuse:
        capture(args.base,args.directory,args.reviewed)
    torch.cuda.empty_cache()
    train(args.base,args.directory,args.epochs)
