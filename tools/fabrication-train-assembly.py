"""Train a denoising graph decoder from randomized assemblies, without prop IDs."""
from pathlib import Path
import json
import random
import sys

import torch
from torch import nn

# Each line describes a local feature, not a complete shape. Latent slots are
# sampled conditional on their mounting surface. Mask a slot or its parent,
# substitute a noise word, and ask the network to recover the whole graph.
terms = {
    'housing': 'housing enclosure cabinet cupboard chassis locker equipment appliance machine electrical electric powered mechanism motor washing',
    'slab': 'surface slab top tabletop board table worktop furniture plank flat seat sitting seated',
    'shell': 'vessel basin bowl container pan pot tank barrel pail jar pitcher jug kettle bottle canister liquid',
    'hull': 'vehicle wagon carriage chassis pedal pedals wheeled axle bicycle',
    'legs': 'leg legs supports feet foot supported',
    'stem': 'stem pedestal stand column swivel pivot adjustable',
    'roll': 'wheel wheels tire tires casters rollers axle axles',
    'box': 'basket bin boxes tub cargo tray box open',
    'cup': 'chamber jar bowl jug reservoir hopper canister carafe mixing grinding blending whirling chopping spinning shredding',
    'cap': 'lid cover cap lidded closed stopper sealing',
    'loop': 'handle handles grip loop carrying',
    'pour': 'nozzle spout pouring pour outlet tap dispensing',
    'arm': 'backrest back support rest upright',
    'rail': 'bars slats rails railing slatted fencing sides',
    'frame': 'glass mirror mirrors reflecting reflective reflection dressing',
    'steer': 'handlebar handlebars steering steer handlebars pedals',
    'access': 'door doors hinged hatch compartment storage opening washing stored',
    'controls': 'knob switch controls buttons dial control button adjustable settings temperature timer electric powered',
    'rotor': 'rotor blades blade cutting spinning whirling chopping shredder shredding blending',
    'stretch': 'wide broad long multiple several bench',
    'low': 'low short shallow small',
    'high': 'tall high deep upright vertical',
}
# Choices with a shared physical parent are exclusive. Other slots can
# coexist independently. Repeated zeros vary the chance of an empty mount.
roots = ['housing', 'slab', 'shell', 'hull']
actions = list(terms)[len(roots):]
vocab = sorted(set(' '.join(terms.values()).split()))
ids = {word:i for i,word in enumerate(vocab)}
rng = random.Random(4917)
torch.manual_seed(4917)
torch.set_num_threads(3)


def assembly():
    base = rng.choice(roots)
    above = rng.choice({
        'housing': ['', '', 'cup', 'box', 'cup'],
        'slab': ['', 'frame', 'arm', 'rail', 'arm', ''],
        'shell': [''],
        'hull': ['', 'box', 'arm', 'box'],
    }[base])
    below = rng.choice({
        'housing': ['', '', '', 'roll', 'legs'], 'slab': ['legs', 'legs', 'stem', 'roll'],
        'shell': ['', '', '', 'stem', 'legs'], 'hull': ['roll'],
    }[base])
    graph = {base, above, below}
    if base == 'housing':
        if rng.random() < (.24 if above else .78):
            graph.add('access')
        if rng.random() < .78:
            graph.add('controls')
    if above == 'cup' and rng.random() < .65:
        graph.add('rotor')
    if base == 'shell' or above in ('cup', 'box'):
        if rng.random() < (.85 if above == 'cup' else .51):
            graph.add('cap')
        if rng.random() < .64:
            graph.add('loop')
        if above != 'box' and rng.random() < .32:
            graph.add('pour')
    if below == 'roll' and base != 'housing' and rng.random() < .76:
        graph.add('steer')
    if rng.random() < .31:
        graph.add('stretch')
    graph.add(rng.choice(['', '', '', 'low', 'high']))
    graph.discard('')
    # Half-extents in the mesher's local frame, height of the support,
    # height of the top attachment. A top load changes the body beneath it.
    w,h,d = {'housing':(.4,.45,.31), 'slab':(.49,.06,.38),
             'shell':(.37,.32,.37), 'hull':(.20,.07,.56)}[base]
    if above in ('cup','box'):
        h *= .43
        w *= .79
    if 'stretch' in graph:
        w *= 1.52
    support = .36 if below in ('legs','stem') else .16
    rise = .39 if above in ('arm','frame','rail') else .34
    if 'low' in graph:
        h *= .68
        support *= .49
        rise *= .78
    if 'high' in graph:
        h *= 1.43
        support *= 1.25
        rise *= 1.25
    dims = [n*rng.uniform(.93,1.07) for n in (w,h,d,support,rise)]
    cues = set()
    for key in sorted(graph):
        if rng.random() < (.13 if key==base else .20):
            continue
        cues.update(rng.sample(terms[key].split(),rng.choice([1,1,2,3])))
    if rng.random() < .42:
        cues.add(rng.choice(vocab))
    return sorted(ids[s] for s in cues), roots.index(base), [int(k in graph) for k in actions], dims, tuple(sorted(graph))


def fit():
    rows = [assembly() for _ in range(36000)]
    # Hold out entire combinations, including every noisy variant of each.
    signatures = sorted(set(row[-1] for row in rows))
    unseen = set(rng.sample(signatures,len(signatures)//6))
    train = torch.tensor([i for i,row in enumerate(rows) if row[-1] not in unseen])
    valid = torch.tensor([i for i,row in enumerate(rows) if row[-1] in unseen])
    print('Distinct graphs, held-out graphs, training and test rows:',len(signatures),len(unseen),len(train),len(valid))
    x = torch.zeros(len(rows),len(ids))
    for i,(cues,*_) in enumerate(rows):
        x[i,cues] = 1
    _, r, a, g, _ = zip(*rows)
    r,a,g = torch.tensor(r),torch.tensor(a,dtype=torch.float),torch.tensor(g)
    widths = [len(roots),len(actions),5]
    net = nn.Sequential(nn.Linear(len(ids),72), nn.ReLU(), nn.Linear(72,sum(widths)))
    opt = torch.optim.AdamW(net.parameters(),lr=.006)
    for epoch in range(26):
        for b in train[torch.randperm(len(train))].split(384):
            root,edges,geo = net(x[b]).split(widths,dim=1)
            loss = nn.functional.cross_entropy(root,r[b])
            loss += 7*nn.functional.binary_cross_entropy_with_logits(edges,a[b])
            loss += 18*(geo-g[b]).square().mean()
            opt.zero_grad()
            loss.backward()
            opt.step()
    with torch.no_grad():
        layers = []
        for layer in (net[0],net[2]):
            mat = torch.cat([layer.weight,layer.bias[:,None]],1)
            scale = mat.abs().max().item()/127
            q = (mat/scale).round()
            layer.weight.copy_(q[:,:-1]*scale)
            layer.bias.copy_(q[:,-1]*scale)
            layers.append([scale,q.int().tolist()])
        root,edges,geo = net(x[valid]).split(widths,dim=1)
        chosen = edges.sigmoid()>.6
        correct = (a[valid]*chosen).sum()
        print('Root accuracy, edge precision/recall, size MAE:', (root.argmax(1)==r[valid]).float().mean().item(),
              (correct/chosen.sum()).item(),(correct/a[valid].sum()).item(),(geo-g[valid]).abs().mean().item())
    data = dict(vocab=ids,roots=roots,actions=actions,layers=layers)
    Path(sys.argv[1]).write_text(json.dumps(data,separators=(',',':'))+'\n')


if __name__ == '__main__':
    fit()
