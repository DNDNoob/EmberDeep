"""Fit the final Qwen RMSNorm for the Fabricator's constrained inventory tokens.

Offline only. Pass a local Qwen2.5-Coder-1.5B-Instruct directory and an output
JSON path. Requires PyTorch CUDA, transformers 4.55 and safetensors. No game
prompts, test cases or object names are used as labels.
"""
import argparse
import hashlib
import json
from pathlib import Path
import random
import re
import time

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer


BASE = 'c1b9b30e907950516ba3c646bdf570d8084c25a6410a0cdca80cf04b11bc13a8'
ROOT = Path(__file__).parent
SOURCE = (ROOT / 'fabrication-planner.mjs').read_text(encoding='utf-8')
SYSTEM = re.search(r"const shortInstructions='([^']+)'", SOURCE)[1]


def options(key):
    return re.findall(r"'([^']+)'", re.search(r'const '+key+r'=choice\(([^)]+)\)', SOURCE)[1])


SHAPES, COLORS, FACES = map(options, ('primitive', 'palette', 'faceChoice'))
# Local shape descriptions only. The four parts are sampled independently.
WORDS = {
    'box': 'rectangular panel|flat plate|square base|rectangular case|flat board|block|flat screen|cuboid shell|rectangular housing|square pad|flat shelf|square slab',
    'cylinder': 'round shaft|pipe|straight tube|circular base|pole|cylindrical casing|rod|round disk|barrel|round wheel|narrow stem|thick post',
    'ellipsoid': 'oval body|rounded head|ball|oval shell|bulb|globe|sphere|egg shaped part|rounded knob|oval pad|bead',
    'cone': 'pointed tip|sharp point|conical top|tapered spike|pointed horn|cone shaped end|conical body|spike',
    'dome': 'rounded lid|half sphere|domed cover|rounded cap|hemisphere|curved hood|arched cap|rounded shade',
    'torus': 'circular loop|ring|rim|rubber tire|hoop|round frame|round band|donut shaped part|round loop',
    'capsule': 'rounded grip|smooth handle|padded bar|rounded rod|rounded handle|hand grip|elongated cushion|rounded stem',
    'wedge': 'sloped plate|sloping block|angled blade|triangular fin|wedge shaped part|ramp|sloping face',
    'arch': 'arched frame|curved handle|arched opening|inverted U|arched top|arched support|u shaped handle',
    'spindle': 'pointed oval|tapered shaft|spindle shaped part|long pointed body|tapered rod|pointed ends',
    'frustum': 'flared tube|flared rim|truncated cone|tapered cylinder|tapered cup|flared base|tapered cover',
    'roof': 'pitched top|peaked cover|sloping roof|gable|peaked roof|pitched cover|peaked top',
}
POSITION = ['on top','underneath','on the front','on the left','on the right','on the back','on both sides','at four bottom corners']

# The language head predicts a joint geometry token. No caption names a
# complete object. Hold the final two wordings of each local form for testing.
PROFILE_WORDS = {
    'block':'box|housing|thick case|cube|base unit|rectangular body|cuboid|enclosure',
    'panel':'screen|door|backrest|flat upright plate|display|front cover|wall|vertical sheet',
    'slab':'tabletop|flat base|seat|shelf|deck|platform|flat top|horizontal board',
    'column':'pillar|upright tube|cylindrical body|drum|barrel|vertical cylinder|thick post|round tower',
    'bar':'crossbar|horizontal rail|axle|beam|brace|horizontal strut|wide strip',
    'rod':'stem|pole|thin shaft|post|leg|stick|antenna|slender upright',
    'disk':'button|dial|round plate|circular cover|flat circular base|knob|coin|flat disk',
    'tube':'open pipe|hollow tube|nozzle|hollow barrel|tubular opening|spout|hollow cylinder',
    'bowl':'basin|cup|round container|open vessel|bucket|deep dish|pot|open jar',
    'ball':'sphere|spherical head|globe|ball|round bead|spherical knob|orb',
    'oval':'oblong cushion|egg|ellipsoid|oval body|ovoid|oval pad|egg shaped shell',
    'cone':'conical cap|spike|point|conical tip|pointed end|pointed top|sharp tip',
    'dome':'domed cover|hemisphere|rounded cap|half sphere|round hood|curved top|hemispherical lid',
    'ring':'loop|rim|hoop|circular band|round frame|torus|circular loop',
    'arch':'archway|arched top|curved frame|U shaped support|arched cover|arched opening|arch',
    'wedge':'ramp|sloping block|angled base|triangular body|slope|triangular fin|sloping plate',
    'roof':'gable|peaked cover|pitched canopy|pitched top|tent shaped cover|peaked top|pitched roof',
    'handle':'carrying strap|grab handle|loop grip|curved handle|pull|handgrip|arched handle',
    'wheel':'tire|caster|roller|wheel|pair of tires|rubber wheels|rolling wheel',
    'blade':'flat blade|paddle|fin|thin wing|tapered plate|propeller blade|flat paddle',
    'taper':'flared cone|truncated cone|tapered cylinder|flared top|funnel|flared rim|tapered body',
}


def examples(n, test=False):
    rng = random.Random(88031 if test else 882)
    for _ in range(n):
        kinds = rng.choices(SHAPES, weights=None if WORDS is PROFILE_WORDS else [6,6,3,1,1,2,2,1,1,1,1,1], k=4)
        names = []
        for shape in kinds:
            variants = WORDS[shape].split('|')
            names.append(rng.choice(variants[-2:] if test else variants[:-2]))
        faces = rng.sample(FACES, 3)
        color = rng.choice(COLORS)
        desc = color+' '+names[0]+' with '+', '.join(
            word+' '+POSITION[FACES.index(face)] for word,face in zip(names[1:],faces))
        text = 'Part '+str(rng.randrange(100000))+'\nList the main visible parts of this object. Context: '+desc[:110]
        yield text, [names,kinds,color,faces]


@torch.inference_mode()
def features(base, tokenizer, samples, batch, profiles):
    # Cache the output of the frozen norm. Optimize a relative scale, so
    # zero and negative original gains are preserved without division. At a
    # constrained choice only the first token of each permitted label competes.
    ids = {}
    for label in SHAPES+COLORS+FACES:
        ids[label] = tokenizer.encode(label, add_special_tokens=False)[0]
    indices = list(dict.fromkeys(ids.values()))
    projection = base.get_output_embeddings().weight[indices].float().detach().cpu()
    groups = [SHAPES]*4
    if not profiles:
        groups += [COLORS]+[FACES]*3
    masks = torch.tensor([[i in {ids[v] for v in g} for i in indices] for g in groups])
    collected, targets = [], []
    tokens = []
    for text, parts in samples:
        prefix = tokenizer.apply_chat_template([{'role':'system','content':SYSTEM},{'role':'user','content':text}],
                                                tokenize=True, add_generation_prompt=True)
        answer = json.dumps(parts[:2] if profiles else parts)
        response = tokenizer(answer, add_special_tokens=False, return_offsets_mapping=True)
        starts = [m.start()+1 for m in re.finditer(r'"[^"]+"',answer)][4:]
        positions = [next(j for j,(a,b) in enumerate(response.offset_mapping) if a<=s<b) for s in starts]
        labels = parts[1] if profiles else parts[1]+[parts[2]]+parts[3]
        assert all(response.input_ids[j]==ids[label] for j,label in zip(positions,labels))
        tokens.append((prefix+response.input_ids,[j+len(prefix)-1 for j in positions]))
        targets.append([indices.index(ids[label]) for label in labels])
    # Reuse the exact shared chat prefix and discard each batch's tail.
    prefix = next(i for i,col in enumerate(zip(*(seq for seq,_ in tokens))) if len(set(col))>1)
    cache = base.model(torch.tensor([tokens[0][0][:prefix]],device='cuda'),use_cache=True).past_key_values
    cache.batch_repeat_interleave(batch)
    for offset in range(0,len(tokens),batch):
        seqs = tokens[offset:offset+batch]
        actual = len(seqs)
        seqs += [seqs[-1]]*(batch-actual)
        width = max(len(seq) for seq,_ in seqs)
        inputs = torch.tensor([seq[prefix:]+[tokenizer.pad_token_id]*(width-len(seq)) for seq,_ in seqs],device='cuda')
        positions = torch.tensor([pos for _,pos in seqs],device='cuda')-prefix
        # Padding is on the right and all selected states precede it.
        states = base.model(inputs, past_key_values=cache, use_cache=True).last_hidden_state
        cache.crop(prefix)
        hidden = states[torch.arange(len(seqs),device='cuda')[:,None], positions].float().cpu()
        collected.append(hidden[:actual])
        if offset%(batch*8)==0:
            print('Encoded',offset+len(seqs),'of',len(tokens),round(time.monotonic()-START,1),'s',flush=True)
    return torch.cat(collected),torch.tensor(targets),projection,masks


def fit(data, train_count, output):
    # Use quantization noise during training. Only the final gain changes.
    torch.manual_seed(5023)
    x,y,proj,masks = (v.clone() for v in data)
    delta = torch.zeros(x.shape[-1],requires_grad=True)
    opt = torch.optim.AdamW([delta],lr=.018,weight_decay=.025)
    def scores(features,d):
        return ((features*(1+d))@proj.T).masked_fill(~masks,-1e5)
    def report(d):
        logits = scores(x[train_count:],d)
        match = logits.argmax(2)==y[train_count:]
        loss = torch.nn.functional.cross_entropy(logits.flatten(0,1),y[train_count:].flatten())
        metrics = [loss,match[:,:4].float().mean()]
        if match.shape[1]>4:
            metrics += [match[:,4].float().mean(),match[:,5:].float().mean()]
        return [round(float(v),5) for v in metrics]
    best = report(delta.detach())
    print('Initial validation', '[loss, shape]' if len(best)==2 else '[loss, shape, color, placement]',best,flush=True)
    best_delta = delta.detach().clone()
    for epoch in range(14):
        for idx in torch.randperm(train_count).split(48):
            opt.zero_grad()
            logits = scores(x[idx]*(1+.055*torch.randn_like(x[idx])),delta)
            loss = torch.nn.functional.cross_entropy(logits.flatten(0,1),y[idx].flatten())+.12*delta.square().mean()
            loss.backward()
            opt.step()
            with torch.no_grad():
                delta.clamp_(-.52,.52)
        val = report(delta.detach())
        if val[0]<best[0]:
            best,best_delta = val,delta.detach().clone()
    quantized = (best_delta*240).round().int()
    print('Quantized validation',report(quantized/240),'seconds',round(time.monotonic()-START,1),flush=True)
    if not torch.isfinite(best_delta).all() or quantized.abs().max()==0:
        raise ValueError('No usable gain update. Keep the original model.')
    output.write_text(json.dumps(dict(scale=240,delta=quantized.tolist()),separators=(',',':'))+'\n',
                      encoding='utf-8',newline='\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('base',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--train',type=int,default=1024)
    parser.add_argument('--test',type=int,default=160)
    parser.add_argument('--batch',type=int,default=6)
    parser.add_argument('--cache',type=Path)
    parser.add_argument('--profiles',action='store_true')
    args=parser.parse_args()
    if args.profiles:
        # Short synthetic examples use a compact version of the planner's
        # task. Keep the original instructions for inventory naming in game.
        SYSTEM = ('Describe four distinct visible parts of the object, largest first. Use short physical nouns and counts. '
                  'Give each its closest 3D shape and proportions in order. Output JSON [[four part names],[four shapes],color,[three attachment faces]].')
        SHAPES = options('profile')
        WORDS = PROFILE_WORDS
        assert set(WORDS)==set(SHAPES)
    START=time.monotonic()
    torch.manual_seed(5023)
    torch.set_num_threads(3)
    with (args.base/'model.safetensors').open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=BASE:
            raise ValueError('Expected Qwen2.5-Coder-1.5B-Instruct.')
    tokenizer=AutoTokenizer.from_pretrained(args.base,local_files_only=True)
    model=AutoModelForCausalLM.from_pretrained(args.base,local_files_only=True,torch_dtype=torch.float16,
                                              device_map={'':'cuda'},attn_implementation='sdpa').eval()
    print('Loaded',torch.cuda.get_device_name(),'on CUDA',flush=True)
    data=features(model,tokenizer,[*examples(args.train),*examples(args.test,True)],args.batch,args.profiles)
    if args.cache:
        torch.save(data,args.cache)
    fit(data,args.train,args.output)
