"""Offline queue contract test. No requests leave the process."""
import json
from pathlib import Path
import runpy
import tempfile
import time

root = Path(__file__).parent
teacher = runpy.run_path(str(root/'fabrication-teacher.py'))
cycle = teacher['cycle']
jobs = []
busy = False
batch = 'test-batch'


def fake(path,body=None):
    if path.startswith('/jobs?'):
        return list(jobs)
    if path=='/jobs':
        assert body['source']=='ask' and body['priority']=='background'
        assert body['batch']==batch and body['run_on']=='main'
        jobs.append(dict(body,id=len(jobs)+1,status='queued'))
        return {'ids':[len(jobs)]}
    if path.endswith('/cancel'):
        jobs[int(path.split('/')[2])-1]['status']='cancelled'
        return {}
    if path=='/gamemode':
        return {'on':busy}
    if path=='/update':
        return {'paused':False}
    raise AssertionError(path)


cycle.__globals__['request'] = fake
with tempfile.TemporaryDirectory() as tmp:
    dest = Path(tmp)
    end = time.time()+3600
    busy = True
    assert not cycle(dest,batch,1,end)['newly_submitted']
    busy = False
    assert cycle(dest,batch,1,end)['newly_submitted']==[1]
    assert cycle(dest,batch,1,end)['pending']==[1] and len(jobs)==1
    parts = ['flat tray','side rail','short legs','curved back']
    names = ['alpha','bravo','charlie','delta']
    raw = [dict(name=n,parts=parts) for n in names+['sewing machine','alpha']]
    raw.append(dict(name='echo',parts=['round pad']*4))
    jobs[0].update(status='done',result=json.dumps(dict(rows=raw)))
    assert cycle(dest,batch,1,end)['newly_submitted']==[2]
    assert jobs[1]['model']!=jobs[0]['model']
    verdicts = [dict(index=i,name=n,valid=i!=2) for i,n in enumerate(names)]
    verdicts[1]['name']='alpha'
    jobs[1].update(status='done',result=json.dumps(dict(rows=verdicts)))
    report = cycle(dest,batch,1,end)
    assert report['complete'] and report['accepted']==2
    assert [r[0] for r in json.loads((dest/'reviewed.json').read_text())]==['alpha','delta']
    assert cycle(dest,batch,1,end)['complete'] and len(jobs)==2
    jobs.clear()
    cycle(dest,batch,2,end)
    jobs[0]['status']='running'
    cycle(dest,batch,2,time.time()-1)
    assert [j['status'] for j in jobs]==['running','cancelled']
    assert not teacher['approved']([['alpha',*parts]],'not json')
    examples = runpy.run_path(str(root/'fabrication-part-examples.py'))
    data = [['sample '+chr(97+i//26)+chr(97+i%26),*parts] for i in range(129)]
    teacher['save'](dest/'input.json',data)
    output = list(examples['reviewed_examples'](dest/'input.json'))
    assert len(output)==80+128+16 and sum(row[-1] for row in output)==16
print('Passed routing, game pause, restart, holdout, blind review, deadline and training ingestion checks')
