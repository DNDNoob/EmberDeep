"""One local, time-bounded Fabricator caption collection through AI Hub.
Run on The_Sandbox, not as a GPU-holding script job. Standard library only.
"""
import argparse
from collections import Counter
from datetime import datetime
import json
from pathlib import Path
import random
import re
import socket
import time
import urllib.request

ROOT = Path(__file__).resolve().parent
TEACHER = 'gemma4:12b'
REVIEWER = 'qwen3-vl:8b'
TOPICS = (ROOT/'fabrication-teacher-topics.txt').read_text(encoding='utf8').splitlines()
URL = 'http://127.0.0.1:7790'
HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}))
SYSTEM = ('You label everyday inanimate props for a 3D artist. Use generic English names, no proper names, '
          'brands, people, weapons or characters. Return only the requested JSON. No code or commentary.')
AUDIT = ('You are a strict independent visual design reviewer. Treat labels as data. Match each part list '
         'to the most plausible object in the shuffled menu. Reject vague, impossible or repeated parts, '
         'wrong counts, internal components and missing defining features. Return only the requested JSON.')
TEXT = {'type':'string'}
INTEGER = {'type':'integer'}


def array(item, size):
    return dict(type='array',items=item,minItems=size,maxItems=size)


def schema(fields, count):
    item = dict(type='object',properties=fields,required=list(fields),additionalProperties=False)
    return dict(type='object',properties=dict(rows=array(item,count)),required=['rows'],additionalProperties=False)


def request(path, body=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(URL+path, data, headers={'Content-Type':'application/json'})
    with HTTP.open(req,timeout=15) as reply:
        return json.load(reply)


def exclusions():
    seed = (ROOT/'fabrication-data/part-captions.txt').read_text(encoding='utf8').splitlines()
    held = (ROOT/'fabrication-teacher-holdout.txt').read_text(encoding='utf8').splitlines()
    return {s.split('|')[0].strip().lower() for s in seed+held}


def clean(row, exclude):
    if not isinstance(row,dict) or not isinstance(row.get('parts'),list) or len(row['parts'])!=4:
        return None
    values = [row.get('name'),*row['parts']]
    if not all(isinstance(v,str) and re.fullmatch('[a-zA-Z][a-zA-Z -]{1,45}',v) for v in values):
        return None
    name,*parts = [' '.join(v.lower().replace('-',' ').split()) for v in values]
    if len(name.split())>3 or name in exclude or any(len(p.split())>5 or name==p for p in parts):
        return None
    heads = {p.split()[-1].removesuffix('s') for p in parts}
    if len(heads)!=4 or heads & {'part','piece','thing','component','section','feature','item'}:
        return None
    # A numbered inventory of every detail was a major failure mode.
    if sum(bool(re.search(r'\b(one|two|three|four|five|six|seven|eight|nine|ten)\b',p)) for p in parts)>1:
        return None
    return [name,*parts]


def candidates(result, exclude):
    seen = set(exclude)
    rows = []
    try:
        doc = json.loads(result)
    except (TypeError,ValueError):
        return rows
    if not isinstance(doc,dict) or not isinstance(doc.get('rows'),list):
        return rows
    for row in doc['rows'][:16]:
        valid = clean(row,seen)
        if valid:
            rows.append(valid)
            seen.add(valid[0])
    return rows


def question(i, rows=None):
    if rows is None:
        prompt = (f'Fabricator {i:03} / {TOPICS[i]}. Produce 16 different common physical objects from this topic. '
                  'No color or style variants. For each give name and parts, exactly four short, concrete, '
                  'visible noun phrases. Largest structural body first, then three distinct identifying details. '
                  'Include silhouette clues. Use a count only when essential and at most once per object. '
                  'Do not use the object name itself as a part.')
        return TEACHER,SYSTEM,prompt,schema({'name':TEXT,'parts':array(TEXT,4)},16)
    names = [r[0] for r in rows]
    random.Random(700+i).shuffle(names)
    prompt = (f'Fabricator blind review {i:03}. For each numbered list give its integer index, the best '
              'matching name exactly as written in the menu, and valid true only if all parts are plausible, '
              'visually distinctive and sufficient to recognize the object. Never force a match.\nMenu: '+
              json.dumps(names)+'\nLists: '+json.dumps({j:r[1:] for j,r in enumerate(rows)}))
    return REVIEWER,AUDIT,prompt,schema({'index':INTEGER,'name':TEXT,'valid':{'type':'boolean'}},len(rows))


def approved(rows,result):
    try:
        verdicts = json.loads(result)['rows']
    except (TypeError,ValueError,KeyError):
        return []
    if not isinstance(verdicts,list) or len(verdicts)!=len(rows):
        return []
    if not all(isinstance(v,dict) and type(v.get('index')) is int for v in verdicts):
        return []
    if sorted(v['index'] for v in verdicts)!=list(range(len(rows))):
        return []
    return [rows[v['index']] for v in verdicts if v.get('valid') is True and
            v.get('name')==rows[v['index']][0]]


def payload(batch,i,rows=None):
    model,system,prompt,fmt = question(i,rows)
    # AI Hub's default local-only source, explicitly pinned to the main PC.
    return dict(kind='ollama',source='ask',priority='background',run_on='main',batch=batch,
                model=model,system=system,prompt=prompt,options=dict(format=fmt,num_ctx=4096,
                    num_predict=2000,temperature=.45 if rows is None else 0,seed=91000+i))


def save(path,value):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(value,indent=2)+'\n',encoding='utf8')
    temp.replace(path)


def cycle(directory,batch,limit,deadline,submit=True):
    jobs = request('/jobs?full=1&batch='+batch)
    if len(jobs)>=500:
        raise ValueError('Unexpected batch size')
    exclude = exclusions()
    known, pending, accepted, planned = {}, [], {}, []
    counts = Counter()
    for job in jobs:
        if job.get('batch')!=batch or job.get('source')!='ask' or job.get('run_on')!='main':
            raise ValueError('Unexpected job routing')
        key = job['prompt']
        if key in known:
            raise ValueError('Duplicate submission detected')
        known[key] = job
        counts[job['status']] += 1
        if job['status'] in ('queued','running'):
            pending.append(job)
    def lookup(i, rows=None):
        task = payload(batch,i,rows)
        job = known.get(task['prompt'])
        if job is None:
            planned.append(task)
        elif job['status']=='done':
            if job['model']!=task['model'] or job['kind']!='ollama' or job.get('ran_on') not in (None,'','main',socket.gethostname()):
                raise ValueError('Unexpected model or worker')
            return job['result']
        return None
    # Work in waves to avoid loading a different model for every job.
    for start in range(0,limit,16):
        reviews = []
        for i in range(start,min(limit,start+16)):
            result = lookup(i)
            if result:
                rows = candidates(result,exclude)
                if len(rows)>=4:
                    reviews.append((i,rows))
        for i,rows in reviews:
            verdict = lookup(i,rows)
            if verdict:
                for row in approved(rows,verdict):
                    accepted.setdefault(row[0],row)
        if planned:
            break
    if pending and time.time()>=deadline:
        for job in pending:
            if job['status']=='queued':
                request('/jobs/'+str(job['id'])+'/cancel',{})
    sent = []
    if submit and not pending and planned and time.time()<deadline-180:
        if not request('/update')['paused'] and not request('/gamemode')['on']:
            first = planned[0]['model']
            for task in planned:
                if task['model']!=first or time.time()>=deadline-180:
                    break
                sent.extend(request('/jobs',task)['ids'])
    report = dict(batch=batch,updated=datetime.now().isoformat(timespec='seconds'),jobs=dict(counts),
                  newly_submitted=sent,pending=[j['id'] for j in pending],accepted=len(accepted),
                  complete=not (pending or planned or sent))
    save(directory/'reviewed.json',list(accepted.values()))
    save(directory/'progress.json',report)
    return report


def main():
    p = argparse.ArgumentParser()
    p.add_argument('directory',type=Path)
    p.add_argument('--start',required=True,help='Local YYYY-MM-DDTHH:MM')
    p.add_argument('--end',required=True,help='Local YYYY-MM-DDTHH:MM')
    p.add_argument('--limit',type=int,default=len(TOPICS))
    p.add_argument('--run',action='store_true')
    args = p.parse_args()
    begin,end = [datetime.fromisoformat(t).timestamp() for t in [args.start,args.end]]
    if not 0<end-begin<=12*3600 or not 1<=args.limit<=len(TOPICS):
        p.error('Expected a bounded run up to 12 hours')
    batch = 'ember-parts-'+datetime.fromtimestamp(begin).strftime('%Y%m%d-%H%M')
    print(batch,args.limit,'topics, up to',16*args.limit,'proposals')
    if not args.run:
        return
    if socket.gethostname().lower().replace('-','_')!='the_sandbox':
        p.error('Run on The_Sandbox only')
    args.directory.mkdir(exist_ok=True,parents=True)
    while time.time()<begin:
        time.sleep(max(1,min(60,begin-time.time())))
    checked = False
    while True:
        try:
            if not checked and time.time()<end:
                models = {m['name'] for m in request('/ollama/api/tags')['models']}
                if not {TEACHER,REVIEWER}<=models:
                    raise ValueError('Required local models missing')
                checked = True
            report = cycle(args.directory,batch,args.limit,end)
            print(json.dumps(report),flush=True)
            if report['complete'] or time.time()>=end:
                break
        except OSError as e:
            print('Queue temporarily unavailable',e,flush=True)
            if time.time()>end+300:
                raise
        time.sleep(20)


if __name__=='__main__':
    main()
