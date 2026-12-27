# Runs a stage of Aritea's and Ezonai's build (../ari) for a townsperson: the same code with named changes. Every change must match, so an edit
# there can't slip past unseen. A change may list several spellings of what it replaces; one of them must be there.
import os,sys,textwrap
import people                                          # ours: ../ari's stages import a module of this name too, and find this one already loaded
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','ari');sys.path.insert(1,A);sys.path.insert(1,os.path.join(A,'..','people'))
def source(name,subs=(),start=None,upto=None):
    s=open(os.path.join(A,name)).read()
    s=s.replace("ME=='aritea'","GIRL").replace("ME=='ezonai'","(not GIRL)").replace("[ME]","['aritea' if GIRL else 'ezonai']")
    if start:i=s.index(start);j=s.rfind('\n',0,i)+1;s=s[i if s[j:i].strip() else j:]
    if upto:s=s[:s.index(upto)]
    s=textwrap.dedent(s)                               # a piece from inside a branch stands on its own
    for a,b in subs:
        a=[a] if isinstance(a,str) else a;hit=[q for q in a if q in s];assert hit,(name,a[0][:90]);s=s.replace(hit[0],b)
    return s
def run(name,g,subs=(),start=None,upto=None):
    os.environ['NPC']='ossi';g.update(ME=people.ME,P_=people.P_,GIRL=people.GIRL,hair_field=people.hair_field,__file__=os.path.join(A,name))
    exec(compile(source(name,subs,start,upto),os.path.join(A,name),'exec'),g);return g
