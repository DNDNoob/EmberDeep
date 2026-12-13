"""Offline rank-constrained Qwen fine-tune for the four visible part names.
Run with the same local base and environment as fabrication-train-language.py.
Only the last down projection is adapted. Its input and residual are frozen,
so one frozen forward pass suffices for all epochs. No game prompts needed.
"""
import argparse
import hashlib
import json
from pathlib import Path
import base64
import gzip
import runpy
import subprocess
import time

import torch
import torch.nn.functional as F
from transformers import AutoModelForCausalLM, AutoTokenizer

ROOT = Path(__file__).resolve().parent
config = runpy.run_path(str(ROOT / 'fabrication-train-language.py'))
CAPTIONS = ROOT / 'fabrication-data/part-captions.txt'


def samples(tok):
    rows = []
    validation = False
    for line in CAPTIONS.read_text(encoding='utf8').splitlines():
        if line.startswith('#'):
            validation |= line.startswith('# Validation')
            continue
        name, *parts = line.split('|')
        assert len(parts) == 4 and all(parts)
        rows.append((name, parts, validation))
    names = [row[0] for row in rows]
    assert len(set(names)) == len(rows)
    script = """import {describePropNoun} from './fabrication-lexicon.mjs';
        console.log(JSON.stringify(process.argv.slice(1).map(s=>describePropNoun(s)||'')))"""
    definitions = json.loads(subprocess.check_output(['node','--input-type=module','-e',script,*names], cwd=ROOT))
    for (name,parts,val), context in zip(rows,definitions):
        prompt = name.capitalize()+'\nList the main visible parts of this object.'
        if context:
            prompt += ' Context: '+context[:110]
        prefix = tok.apply_chat_template([dict(role='system',content=config['SYSTEM']),
                                          dict(role='user',content=prompt)], add_generation_prompt=True)
        answer = '['+json.dumps(parts)+', ['
        enc = tok(answer, add_special_tokens=False, return_offsets_mapping=True)
        # Include noun tokens and the end of each phrase, skip forced brackets.
        positions = [len(prefix)+i for i,(a,b) in enumerate(enc.offset_mapping)
                     if a >= 3 and (answer[a:b].strip().isalpha() or answer[a]=='"')]
        yield prefix+enc.input_ids, positions, val


@torch.no_grad()
def capture(base):
    with (base/'model.safetensors').open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=config['BASE']:
            raise ValueError('Expected Qwen2.5-Coder-1.5B-Instruct')
    tok = AutoTokenizer.from_pretrained(base,local_files_only=True)
    data = sorted(samples(tok),key=lambda x:len(x[0]))
    model = AutoModelForCausalLM.from_pretrained(base, local_files_only=True, torch_dtype=torch.float16,
                device_map={'':'cuda'},attn_implementation='sdpa').eval()
    net = model.model
    layer = net.layers[-1].mlp.down_proj
    print('Capturing',len(data),'captions on',torch.cuda.get_device_name())
    cached = {}
    def hook(key):
        def save(module,inputs):
            cached[key] = inputs[0]
        return save
    layer.register_forward_pre_hook(hook('activation'))
    net.norm.register_forward_pre_hook(hook('residual'))
    batch = 6
    prefix = next(i for i,col in enumerate(zip(*(s for s,_,_ in data))) if len(set(col))>1)
    cache = net(torch.tensor([data[0][0][:prefix]],device='cuda'),use_cache=True).past_key_values
    cache.batch_repeat_interleave(batch)
    output = []
    for i in range(0,len(data),batch):
        rows = data[i:i+batch]
        width = max(len(s) for s,_,_ in rows)
        padded = rows+[rows[-1]]*(batch-len(rows))
        ids = torch.tensor([s[prefix:]+[tok.pad_token_id]*(width-len(s)) for s,_,_ in padded],device='cuda')
        net(ids,past_key_values=cache,use_cache=True)
        cache.crop(prefix)
        idx = [(j,t-prefix-1,s[t],val) for j,(s,pos,val) in enumerate(rows) for t in pos]
        j,t,y,val = map(list,zip(*idx))
        output.append((cached['activation'][j,t].cpu(),cached['residual'][j,t].cpu(),
                       torch.tensor(y),torch.tensor(val)))
        print('Captured',i+len(rows),'elapsed',round(time.monotonic()-start,1))
    return (*map(torch.cat,zip(*output)),layer.weight.cpu(),net.norm.weight.cpu(),
            model.get_output_embeddings().weight.cpu())


def fit(data, output, rank=16, columns=512, epochs=12):
    x,h,y,val,w,norm,head = [t.cuda() for t in data]
    train = (~val).nonzero().flatten()
    test = val.nonzero().flatten()
    # Select input channels on the training split only. LoRA's A matrix
    # is implicitly zero on all other channels. Keep group scales frozen.
    idx = x[train].float().square().mean(0).topk(columns).indices
    x = x[:,idx].float()
    step = w.float().reshape(w.shape[0],-1,32).abs().amax(2)[:,idx//32]/7
    codes = (w[:,idx].float()/step).round().clamp(-7,7)
    a = torch.nn.Parameter(torch.randn(rank,columns,device='cuda')*.04)
    b = torch.nn.Parameter(torch.zeros(len(w),rank,device='cuda'))
    optimizer = torch.optim.AdamW([a,b],lr=.003)
    def delta():
        raw = b @ a
        rounded = ((raw/step).round()+codes).clamp(-7,7)-codes
        # Straight-through gradient, real quantized forward pass.
        return raw+(rounded*step-raw).detach(),rounded
    def logits(rows,d):
        hidden = h[rows].float()+x[rows]@d.T
        normalized = F.rms_norm(hidden,(w.shape[0],),norm.float(),eps=1e-6)
        return F.linear(normalized.half(),head).float()
    @torch.no_grad()
    def validate(d):
        scores = [logits(ids,d) for ids in test.split(64)]
        pred = torch.cat(scores)
        return F.cross_entropy(pred,y[test]).item(), (pred.argmax(1)==y[test]).float().mean().item()
    best, acc = validate(delta()[0])
    print('Validation tokens',len(test),'initial CE',best,'accuracy',acc)
    winner = None
    for epoch in range(epochs):
        for rows in train[torch.randperm(len(train))].split(64):
            optimizer.zero_grad()
            d,_ = delta()
            # Discourage generic training nouns and counts from displacing
            # an already plausible answer on an unfamiliar object.
            with torch.no_grad():
                teacher = logits(rows,torch.zeros_like(d)).softmax(1)
            pred = logits(rows,d)
            kl = F.kl_div(pred.log_softmax(1),teacher,reduction='batchmean')
            loss = F.cross_entropy(pred,y[rows]) + .8*kl + .08*(d/step).square().mean()
            loss.backward()
            torch.nn.utils.clip_grad_norm_([a,b],1.)
            optimizer.step()
        with torch.no_grad():
            d,changes = delta()
            ce,acc = validate(d)
            print(epoch+1,'CE',round(ce,4),'accuracy',round(acc,4),'edits',changes.count_nonzero().item(),
                  'elapsed',round(time.monotonic()-start,1))
            if ce < best:
                best = ce
                winner = (a.detach().clone(),b.detach().clone(),changes)
    if winner is None:
        raise ValueError('No validation gain. Keep the previous weights.')
    a,b,changes = winner
    torch.save(dict(columns=idx.cpu(),A=a.cpu(),B=b.cpu()),output/'adapter.pt')
    # Column indices, then signed int8 changes in row-major order. Only
    # these packed-weight differences are needed for the browser experiment.
    buf = idx.cpu().numpy().astype('<u2').tobytes()+changes.cpu().numpy().astype('i1').tobytes()
    packed = base64.b64encode(gzip.compress(buf,mtime=0)).decode('ascii')
    patch = dict(columns=columns,edits=changes.count_nonzero().item(),packed=packed)
    (output/'parts.json').write_text(json.dumps(patch)+'\n',encoding='ascii')
    print('Best CE',best,'patch bytes',len(packed))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('base',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--reuse',action='store_true',help='Reuse frozen.pt from identical inputs')
    args = p.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    start = time.monotonic()
    torch.set_num_threads(3)
    torch.manual_seed(196)
    cache = args.output/'frozen.pt'
    if not args.reuse:
        torch.save(capture(args.base),cache)
    torch.cuda.empty_cache()
    fit(torch.load(cache,weights_only=True),args.output)
