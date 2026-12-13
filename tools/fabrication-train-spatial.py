"""Fit the browser's local part heads. No object prompts or complete assemblies."""
import json
import random
import sys
from pathlib import Path

import torch
from torch import nn

# Isolated geometric primitives and their local descriptions. Dimensions are
# relative to the largest span of the mounting surface, @ follows one axis.
# Offset is a fraction of the supporting face, not a world coordinate.
samples = """
seat cushion padding pad|box base main 18 3 16
boardwalk bed mattress floor foundation|box base main 16 3 25
strip edge scale tape|box base main 29 3 2
console handset controller remote|box base main 20 9 6
cabinet locker cupboard storage|box base main 17 26 14
machine device motor appliance|cylinder base main 15 9 15
deck board plank tabletop platform worktop tray|box base main 25 2 16
housing case enclosure chassis body|box base main 20 14 13
sack pouch bag fabric|box base main 18 20 9
tank vessel barrel reservoir jar container liquid|cylinder base main 13 18 13
orb sphere planet ball|sphere base main 18 18 18
shaft pole stem rod staff handle|cylinder base main 3 23 3
shelter pitched tented|roof base main 19 20 23
rack rail crossbar beam|box base main 27 4 3
trunk wagon carriage|box base main 14 9 23
display screen panel monitor|box base main 24 15 3
bristles brush tuft fibers|frustum above wood .32 .47 .39
blades rotor impeller paddles|blade radial-top-4 silver .18 .10 .57
platter disc turntable plate|cylinder above silver .87 .08 .87
coin slot slit|box front black .26 .06 .06 0 .46 0
sidewalls rails sides|box sides main .07 .53 @.97 0 .86 0
slats bars ribs|box over-x-7 trim .046 .55 .06 0 0 -.82
headboard endboard|box above main @1 .52 .09 0 0 -.85
baseboard footboard|box above main @1 .32 .09 0 0 .85
joystick lever stick|cylinder front trim .12 .12 .21 -.55 .29 0
trigger key|box above trim .25 .12 .10 .46 0 -.18
cup bowl receptacle|frustum above main .58 .50 .81
rimmed flange|cylinder above silver @1.05 .06 @1.05
graduations markings divisions|box over-x-10 trim .018 .12 .035
legs supports struts|box feet-4 trim .12 .86 .12
feet pads|cylinder feet-4 trim .15 .13 .15
casters wheels rollers|cylinder axles black .12 .24 .24
backrest back|box above main @.98 .90 .12 0 0 -.86
armrests arms|box sides main .11 .30 @.91 0 .77 0
handle loop strap grip|arch above trim .53 .36 .16
rim lip|torus above trim @1.04 .08 @1.04
cover lid cap|box above trim @1.03 .12 @1.03
floor bottom base foot plinth|box below trim @1.05 .10 @1.05
stand pedestal|cylinder below trim .55 .14 .55
roof canopy hood|roof above main @1.14 .55 @1.14
panel grille door hatch|box front trim @.84 @.83 .07
display glass screen window|box front teal @.81 @.56 .08 0 .22 0
buttons controls switches|cylinder row-x-4 silver .07 .07 .08 0 -.61 0
switch button knob dial|cylinder front trim .14 .14 .085 .62 -.54 0
pull latch|box front silver .27 .07 .09 0 .57 0
peg hook pin|cylinder front silver .065 .065 .26
pegs hooks pins|cylinder row-x-4 silver .068 .068 .26
antenna aerial|cylinder above silver .055 .86 .055 -.67 0 0
pole stem shaft post neck|cylinder above trim .12 .77 .12
pump|cylinder above trim .22 .27 .22
spout outlet nozzle|cylinder right silver .53 .10 .10 0 .69 0
socket collar ferrule|cylinder above silver .24 .16 .24
tip point|cone above trim .16 .32 .16
head bulb globe|ellipsoid above main .44 .51 .44
pocket pouch|box front main @.76 @.46 .18 0 -.43 0
lens eye|cylinder front teal .38 .38 .21
tines prongs teeth|box over-x-5 silver .08 .54 .08
"""
torch.manual_seed(917)
torch.set_num_threads(3)
rng = random.Random(917)
rows = [line.split('|') for line in samples.strip().splitlines()]
vocab, labels, inputs, targets, geometry = {}, [[], [], []], [], [], []
for words, desc in rows:
    shape, mount, color, *dims = desc.split()
    for _ in range(480):
        word = rng.choice(words.split())
        root = mount == 'base'
        # Randomize parent aspect, adjectives and unreliable upstream choices.
        parent = [rng.uniform(.15, 1) for _ in range(3)]
        parent[rng.randrange(3)] = 1.
        attributes = [word, 'root' if root else 'child']
        sizes = [float(v[1:]) * parent[i] if v.startswith('@') else float(v)
                 for i, v in enumerate(dims[:3])]
        if root:
            sizes = [v / 20 for v in sizes]
        target = [shape, mount, color]
        if rng.random() < .55:
            feature, axis, scale = rng.choice([('wide',0,1.38),('narrow',0,.66),
                ('tall',1,1.42), ('long',1,1.42), ('short',1,.52), ('low',1,.45),
                ('deep',2,1.35), ('shallow',2,.55)])
            attributes.append(feature)
            sizes[axis] *= scale
        if shape == 'box' and rng.random() < .33:
            attributes.append('round')
            target[0] = 'cylinder'
            sizes[2] = sizes[0]
        if rng.random() < .55:
            material = rng.choice(['silver', 'wood', 'black', 'main'])
            attributes.append('mat:' + material)
            target[2] = material
        for k in range(2):
            if rng.random() < .65:
                hint = target[k] if rng.random() < .64 else rng.choice(rows)[1].split()[k]
                attributes.append('hint:' + hint)
        for key in attributes:
            vocab.setdefault(key, len(vocab))
        inputs.append((attributes, parent))
        for names, value in zip(labels, target):
            if value not in names:
                names.append(value)
        targets.append([names.index(value) for names, value in zip(labels, target)])
        geometry.append([v * rng.uniform(.96, 1.04) for v in sizes] +
                        (list(map(float, dims[3:])) or [0.] * 3))

x = torch.zeros(len(inputs), len(vocab)+3)
for i, (attributes, parent) in enumerate(inputs):
    x[i, [vocab[k] for k in attributes]] = 1.
    x[i, -3:] = torch.tensor(parent)
y, g = torch.tensor(targets), torch.tensor(geometry)
widths = [len(names) for names in labels] + [6]
net = nn.Sequential(nn.Linear(x.shape[1],64), nn.ReLU(), nn.Linear(64,sum(widths)))
opt = torch.optim.AdamW(net.parameters(), lr=.008)
train, test = torch.randperm(len(x)).split([len(x)-2000, 2000])
for epoch in range(48):
    if epoch == 36:
        opt.param_groups[0]['lr'] = .002
    for batch in train[torch.randperm(len(train))].split(384):
        *heads, geo = net(x[batch]).split(widths, dim=1)
        loss = sum(nn.functional.cross_entropy(h, y[batch,i]) for i,h in enumerate(heads))
        loss += 32 * (geo-g[batch]).square().mean()
        opt.zero_grad()
        loss.backward()
        opt.step()

def quantize(t):
    scale = t.abs().max().item() / 127
    values = (t / scale).round()
    t.copy_(values * scale)
    return [scale, values.int().tolist()]

with torch.no_grad():
    layers = [quantize(torch.cat((layer.weight, layer.bias[:,None]), dim=1)) for layer in (net[0],net[2])]
    roles = {key:[word for words, desc in rows if (desc.split()[1] == 'base') == (key=='root')
                  for word in words.split()] for key in ('root','child')}
    output = dict(vocab=vocab, labels=labels, roles=roles, layers=layers)
    Path(sys.argv[1]).write_text(json.dumps(output, separators=(',',':'))+'\n')
    *heads, geo = net(x[test]).split(widths, dim=1)
    print('Synthetic holdout accuracy', [(h.argmax(1)==y[test,i]).float().mean().item() for i,h in enumerate(heads)])
    print('Normalized absolute error', (geo-g[test]).abs().mean(0).tolist())
