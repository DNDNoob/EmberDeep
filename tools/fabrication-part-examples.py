"""Offline part caption augmentation. No runtime lookup of these examples."""
import json
from pathlib import Path
import random
import re
import subprocess

DATA = Path(__file__).parent/'fabrication-data'


def captions():
    split = [[], []]
    validation = False
    for line in (DATA/'part-captions.txt').read_text(encoding='utf8').splitlines():
        if line.startswith('#'):
            validation |= line.startswith('# Validation')
            continue
        name, *parts = line.split('|')
        assert len(parts) == len(set(parts)) == 4
        split[validation].append((name,parts))
    return split


def definitions(names):
    script = """import {describePropNoun} from './fabrication-lexicon.mjs';
        console.log(JSON.stringify(process.argv.slice(1).map(s=>describePropNoun(s)||'')))"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',script,*names], cwd=DATA.parent))


def examples(seed=461):
    rng = random.Random(seed)
    train, valid = captions()
    names = [name for name,_ in train+valid]
    assert len(set(names)) == len(names)
    gloss = dict(zip(names,definitions(names)))
    for name,parts in valid:
        yield name,parts,gloss[name],True
    for name,parts in train:
        yield name,parts,gloss[name],False
        # Different readings of the same object. Vary the secondary order,
        # omit the gloss, or simplify a phrase. Keep the main body first.
        for modifier in ('small','large','vintage'):
            tail = rng.sample(parts[1:],3)
            brief = [re.sub(r'^(?:metal|wooden|plastic|glass|thin|thick|wide|flat|long|short) ','',p)
                     if rng.random()<.5 else p for p in [parts[0],*tail]]
            yield modifier+' '+name,brief,gloss[name] if modifier=='small' else '',False
    # Generate out-of-vocabulary compounds. Sample interchangeable parts
    # that co-occur with similar bodies, without storing any assembly plan.
    groups = {}
    for _,parts in train:
        groups.setdefault(parts[0].split()[-1],[]).append(parts)
    families = [group for group in groups.values() if len(group)>1]
    for i in range(352):
        family = rng.choice(families)
        main = rng.choice(family)[0]
        options = list(dict.fromkeys(p for row in family for p in row[1:]))
        features = []
        taken = {main.split()[-1]}
        for phrase in rng.sample(options,len(options)):
            head = phrase.split()[-1]
            if head not in taken:
                taken.add(head)
                features.append(phrase)
                if len(features)==3:
                    break
        assert len(features)==3
        desc = 'a '+main+' with '+', '.join(features[:2])+' and '+features[2]
        rng.shuffle(features)
        yield 'Design '+str(i),[main,*features],desc,False
    # Descriptions with explicit parts, shuffled, including the primary
    # noun at different positions. The same synthetic name never recurs.
    for i in range(352):
        _,parts = rng.choice(train)
        shuffled = rng.sample(parts,4)
        desc = 'made of '+', '.join(shuffled[:3])+' and '+shuffled[3]
        yield 'Model '+str(i),parts,desc,False


def reviewed_examples(path):
    """Use accepted teacher rows in place of artificial caption permutations."""
    import runpy
    teacher = runpy.run_path(str(DATA.parent/'fabrication-teacher.py'))
    exclude = teacher['exclusions']()
    rows = []
    for name,*parts in json.loads(path.read_text(encoding='utf8')):
        if teacher['clean'](dict(name=name,parts=parts),exclude)!=[name,*parts]:
            raise ValueError('Invalid or excluded teacher row')
        exclude.add(name)
        rows.append((name,parts))
    if len(rows)<128:
        raise ValueError('Collect at least 128 distinct reviewed objects before this trial')
    # Keep the existing validation split identical. Trim only new training
    # rows to complete batches, then look up glosses in small command lines.
    train,valid = captions()
    train.extend(rows[:len(rows)//8*8])
    for group,val in [(valid,True),(train,False)]:
        for offset in range(0,len(group),96):
            chunk = group[offset:offset+96]
            for (name,parts),gloss in zip(chunk,definitions([n for n,_ in chunk]),strict=True):
                yield name,parts,gloss,val


def encode(tokenizer, system, reviewed=None):
    for name,parts,context,val in (reviewed_examples(reviewed) if reviewed else examples()):
        prompt = name.capitalize()+'\nList the main visible parts of this object.'
        if context:
            prompt += ' Context: '+context[:110]
        prefix = tokenizer.apply_chat_template([dict(role='system',content=system),
                dict(role='user',content=prompt)],add_generation_prompt=True)
        answer = '['+json.dumps(parts)+', ['
        enc = tokenizer(answer,add_special_tokens=False,return_offsets_mapping=True)
        spans = list(re.finditer(r'"([^"]+)"',answer))
        tokens = []
        history = []
        for part in spans:
            first,end = part.span(1)
            ids = [j for j,(a,b) in enumerate(enc.offset_mapping) if first<=a<end]
            phrase = [enc.input_ids[j] for j in ids]
            # Negative examples are continuations of already used phrases
            # with the very same token prefix. Never penalize the true token.
            for k,j in enumerate(ids):
                bad = sorted({p[k] for p in history if len(p)>k and p[:k]==phrase[:k] and p[k]!=phrase[k]})
                tokens.append((len(prefix)+j-1,phrase[k],*(bad+[-1]*(3-len(bad)))))
            j = ids[-1]+1
            assert enc.offset_mapping[j][0]==end
            tokens.append((len(prefix)+j-1,enc.input_ids[j],-1,-1,-1))
            history.append(phrase)
        yield prefix+enc.input_ids,tokens,val


if __name__ == '__main__':
    # Validate the split and supervision independently of CUDA or training.
    import argparse
    import runpy
    from transformers import AutoTokenizer
    p = argparse.ArgumentParser()
    p.add_argument('base',type=Path)
    p.add_argument('--survey',type=Path)
    args = p.parse_args()
    train = [row for row in examples() if not row[-1]]
    train_names = {name for name,_,_,_ in train}
    valid_names = {name for name,_,_,v in examples() if v}
    assert len(train)==len(train_names)==1024 and len(valid_names)==16
    assert not train_names & valid_names
    assert all(len(set(parts))==4 for _,parts,_,_ in train)
    if args.survey:
        prompts = set(re.split(r'[|\r\n]',args.survey.read_text(encoding='utf-8-sig').lower()))
        assert not prompts & (train_names|valid_names)
    cfg = runpy.run_path(str(DATA.parent/'fabrication-train-language.py'))
    tok = AutoTokenizer.from_pretrained(args.base,local_files_only=True)
    count = masked = 0
    for ids,labels,_ in encode(tok,cfg['SYSTEM']):
        for pos,target,*negative in labels:
            assert ids[pos+1]==target and target not in negative and len(negative)==3
            masked += int(negative[0]>=0)
            count += 1
    assert 0<masked<count
    print(len(train),'training prompts,',len(valid_names),'validation prompts,',count,'tokens,',masked,'repeat masks')
