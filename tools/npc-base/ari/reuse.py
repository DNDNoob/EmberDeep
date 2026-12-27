# Runs a stage of Ossi's build (../people) with named changes. Every change must match, so an edit there can't slip past unseen.
import os
W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','people')
def src(name,subs=(),upto=None,start=None):
    s=open(os.path.join(W,name)).read()
    if start:s=s[s.index(start):]
    if upto:s=s[:s.index(upto)]
    for a,b in subs:
        assert a in s,(name,a[:70]);s=s.replace(a,b)
    return s
def run(name,g,subs=(),upto=None,start=None):
    keep={k:g[k] for k in('ME','P_') if k in g};os.environ['NPC']='ossi'      # its own table of people (who.py) is asked for Ossi; ours is people.py
    g['__file__']=os.path.join(W,name);exec(compile(src(name,subs,upto,start),os.path.join(W,name),'exec'),g);g.update(keep);return g
