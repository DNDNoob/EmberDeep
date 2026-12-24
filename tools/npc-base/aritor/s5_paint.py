# Stage 5 for a townsperson: every texture. ../ari's painters for skin, eyes, linen, leather, hair and trim, with this person's own features; the
# wool of dresses, coat and shawl is ours. s5_paint.py ao | skin | eye misc hair | cloth
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from people import *;import stage,numpy as np
OV=P_['over'];GAR=dict(carter=('tunic','tail','trousers2','jerkin','flaps'),merchant=('tunic','tail','trousers2','coat','flaps'),weaver=('gown','skirt','apron'),matron=('gown','skirt','shawl'))[ME]
args=sys.argv[1:];OLD=P_['age'];WR=.04+.62*OLD
# three small dark nodes in a line down the back of the neck: every Elovi has them
nodes='''NOD=sum(sm(.0036,.0022,np.hypot(x,(z_-q)*.92)) for q in (-.0895,-.1025,-.1155))*(y>.05)
    q_=gp-eyeC;e_=np.intersect1d(Q[use],Q[~use]);e_=q_[e_];e_=e_[(np.abs(e_[:,0])<.022)&(e_[:,2]>-.060)&(e_[:,2]<-.028)];m3=m[:,:,:3];b3=(np.abs(m3[:,:,0])<.03)&(np.abs(m3[:,:,2]+.043)<.022)&(m3[:,:,1]<.03);dn=np.ones((N_,N_));dn[b3]=cKDTree(e_).query(m3[b3])[0];tint(sm(.0030,.0008,dn)*.92,(.20,.09,.08))
    '''
# the shirt and the dress are also worn without what goes over them: their shade is taken without it
BARE="""
if %r:
    full=(gar,S4);gar={k:q for k,q in gar.items() if k not in('jerkin','flaps','apron','shawl')};S4={k:o for k,o in S4.items() if not k.startswith(('Jerkin','Flap','Apron','Shawl','Pin'))};ao=ao_all()
    for k,q in gar.items():n=int(q['nl']);A[k]=ao(q['X'][:n],vnormals(q['X'],q['Fh'])[:n],.2,.004)
    gar,S4=full;pickle.dump(A,open('w/ao.pkl','wb'));tick('ao without the top layer')
"""%(('ao' in args) and OV!='coat')
stage.run('s5_paint.py',globals(),[("GAR=dict(aritea=('gown','skirt'),ezonai=('tunic','tail','trousers2'))['aritea' if GIRL else 'ezonai'];",""),
  ("NOAO=\"('Hair','Lashes','HairCap')\"","NOAO=\"('Hair','Lashes','HairCap','Beard','Mustache','BeardCap')\""),
  ("],upto='# ======================= skin')","],upto='# ======================= skin');exec(BARE,g)"),
  ("GRID=dict(skirt=(96,42,1),tail=(80,20,1))","GRID=dict(skirt=(96,42,1),tail=(80,20,1),flaps=(88,%d,0),apron=(34,44,0),shawl=(92,30,0))"%(9 if OV=='jerkin' else 34)),
  ("tint(mole*0,\")","tint(NOD*.90,\")"),("fr_=\"\"\"\n","fr_=\"\"\"\n    "+nodes.strip()+"\n"),("(lip>.35,.8,.04)","(lip>.35,.8,%.3f)"%WR),
  (["tint(under*.16,","tint(under*.06,"],"tint(under*%.2f,"%(.12+.30*OLD)),("*.20*front,(.68,.54,.44))\",\"*%.3f*front,(.68,.54,.44))\"%(.20*P_['freckles'])","*.20*front,(.68,.54,.44))\",\"*%.3f*front,(.70,.56,.46))\"%(.05+.5*P_['age'])"),
  # the hair is painted pale to be dyed, but what shows of the scalp between the strands, and the brows, are always dark
  ("g['HAIRC']=np.array(P_['hair'])*.55/SK","g['HAIRC']=np.array(P_['brow'])*.9/DUSK"),("g['BROW']=np.array(P_['brow'])/SK","DUSK=np.array([.50,.36,.26]);g['BROW']=np.array(P_['brow'])/DUSK"),(["%((.95,)*2 if girl else (.90,)*2)","%((.74,)*2 if girl else (.86,)*2)"],"%((.90,)*2 if girl else (.94,)*2)"),(["bw=%.4f*\"%(.0055 if girl else .0052)","bw=%.4f*\"%(.0041 if girl else .0050)"],"bw=%.4f*\"%(.0044 if girl else .0054)"),
  (["al*=(1+.022*f0+.016*f1+.020*f2+.018*f3)"],"al*=(1+.040*f0+.030*f1+.030*f2+.022*f3)")],upto="if 'cloth' in args:")
def hem(W_,H_,wid,hgt):
    """the dress's sewing, drawn flat: two dark bands above the hem and a narrow woven line between"""
    v=(np.arange(H_)+.5)/H_*hgt;o=np.zeros((H_,W_,4),np.uint8);u=(np.arange(W_)+.5)/W_
    for a,b_,c in ((.055,.070,60),(.078,.112,96),(.120,.126,60)):
        m=(v>a)&(v<b_);o[m,:,:3]=c;o[m,:,3]=210
    m=(v>.084)&(v<.106);t=np.abs(((u*64)%1)*2-1);vv=((v-.095)/.011);k=(np.abs(t[None]-.5)*2+np.abs(vv[:,None])<1.)&m[:,None];o[k]=(214,206,190,235);return o
story_hem=hem
def dark(k,P,uv,w,big):
    """what is woven into the shawl, the coat and the apron, as a multiplier of the dye"""
    vv,uu=uv;l=lambda x,a:sm(a,a*.55,np.abs(((x)%1)-.5))
    if k=='shawl':r=1-.42*l(vv*4.0+.10,.16)-.30*l(uu*16,.13)-.18*l(vv*8.+.35,.05)
    elif k=='apron':r=1-.45*(sm(.045,.050,vv)*sm(.075,.070,vv)+sm(.085,.088,vv)*sm(.097,.094,vv))
    else:r=1-.34*sm(.10,.05,np.abs((((P[:,:,0] if k=='coat' else uu*1.35)/.045)%1)-.5))
    return r
if 'cloth' in args:
    mine='''        elif k in('coat','flaps','apron','shawl') and OV!='jerkin':
            wool=k!='apron';c=np.ones((N_,N_,3))*lin(PALE)*(1+.10*big+(.20 if wool else .13)*w)[:,:,None];vv,uu=np.mgrid[0:N_,0:N_]/N_;c=c*dark(k,P,(vv,uu),w,big)[:,:,None];h=h*(1.9 if wool else 1.4)
            if wool:h=h+.00016*noise3(P,.0022,81,2);c=c*(1+.10*noise3(P,.0030,82,2))[:,:,None]
            else:
                f=noise3(P,.05,83,3);st=sm(.35,1.3,f+.5*np.exp(-((P[:,:,2]-.80)/.14)**2)-.1)*.35;c=c*(1-st[:,:,None]*np.array([.30,.45,.62]));cr=noise3(P*[1,1,.45],.020,69,3);h=h+.0007*(1-np.abs(cr))**3
        else:'''
    stage.run('s5_paint.py',globals(),[("(('gown',2048),('skirt',2048)) if girl else (('tunic',2048),('tail',1024),('trousers2',1024))","%r"%(tuple((k,2048 if k in('gown','skirt','tunic') else 1024) for k in GAR),)),
      ("cand=rg.permutation(np.where(sh)[0])","cand=[]"),("        else:\n            col=lin(P_['dyes']['trousers'])",mine+"\n            col=lin(P_['dyes']['trousers'] if k=='trousers2' else 0x6b4a30)"),("save('trousers2_r',r_,False)","save(k+'_r',r_,False)")],start="if 'cloth' in args:",upto="if 'misc' in args:")
stage.run('s5_paint.py',globals(),[("    if girl:\n        # woven braid","    if True:\n        # woven braid"),(["lc=np.array(P_['brow'])*(.42 if girl else .8)","lc=np.array(P_['brow'])*(.75 if girl else .7)","lc=np.array(P_['brow'])*(1.0 if girl else .8)"],"lc=np.array(P_['brow'])*.8"),
  ("[(\"gy=rng.random()<.07\",\"gy=False\")","[(\"    if TEB:\\n        # white locks\",\"    if %r:\\n        # white locks\"%(not girl)),(\"gy=rng.random()<.07\",\"gy=False\")")],start="if 'misc' in args:")
