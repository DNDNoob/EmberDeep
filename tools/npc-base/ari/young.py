# Takes a few years off a face: the ordinary differences between a grown head and a sixteen- or seventeen-year-old's. Meters from the point
# between the eyes (x out, y back, z up). Everything near moves together, so lids stay on the eyes and lips on the teeth.
import numpy as np
from gnm import G
def younger(V,eye,ex,k):
    """V: the head's points; ex: half the distance between the eyes; k: how much of each change (people.py)"""
    p=V-eye;x,y,z=p.T;ax=np.abs(x);up,lo=G('upper_lip'),G('lower_lip');lip=p[up&(ax<.003)][:,2].min();no=p[G('nose_region')];tip=no[np.argmin(no[:,1])]
    g=lambda d,s:np.exp(-(d/s)**2);sm=lambda a,b,v:np.clip((v-a)/(b-a),0,1)**2*(3-2*np.clip((v-a)/(b-a),0,1));fr=sm(.075,.035,y);d=np.zeros_like(V)
    for sg in(1,-1):                                                   # larger eyes for the face
        c=np.array([sg*ex,0,0]);q=p-c;w=np.exp(-(np.linalg.norm(q,axis=1)/.0195)**4);d+=q*(k['eyes']*w)[:,None]
    d[:,2]+=k['short']*fr*np.where(z<0,np.minimum(-z,.105)*sm(-.175,-.118,z),0)      # a shorter middle and lower face
    d[:,0]-=x*k['jaw']*(1-.35*k['soft'])*sm(.085,.03,y)*g(z+.098,.030)                                 # the jaw narrows to a smaller chin
    wide=g(z-tip[2]+.008,.013)*sm(.030,.016,ax)*sm(.012,-.008,y);d[:,0]-=x*k['nose']*wide
    d[:,0]-=x*k['nose']*.7*g(z+.012,.016)*sm(.016,.008,ax)*sm(.012,-.002,y)          # a slimmer bridge
    t=g(ax,.012)*g(z-tip[2],.012)*sm(.0,-.02,y);d[:,2]+=.0018*k['tip']*t;d[:,1]+=.0016*k['tip']*t
    m=g(z-lip,.013)*sm(.036,.022,ax)*fr;d[:,0]-=x*k['mouth']*m
    d[:,1]-=.0012*k['lips']*g(z-lip,.0075)*g(ax,.016)*sm(.0,-.012,y)                 # fuller lips
    c=g(ax-.043,.015)*g(z+.048,.018)*fr;d[:,0]+=np.sign(x)*.0016*k['cheek']*c;d[:,1]-=.0016*k['cheek']*c       # rounder cheeks, and no hollow under them
    d[:,0]-=x*k['narrow']*sm(.020,.050,ax)*sm(.135,.095,y)*sm(-.125,-.095,z)          # narrower temples and cheekbones: a longer oval
    e_=G('ears');w=np.where(e_,sm(.060,.072,ax),0);d[:,0]-=x*k['ears']*w;d[:,1]+=.06*k['ears']*w     # ears closer to the head and back, behind her hair
    s=np.interp(z,[-.135,-.115,-.10,-.09,-.08,-.07,-.06,-.05,-.04,-.025],(1-k['soft'])*np.array([0,.08,.15,.15,.13,.115,.08,.05,.02,0])+k['soft']*np.array([0,.05,.10,.10,.070,.040,.018,.005,0,0]))*sm(.125,.075,y);d[:,0]-=x*k['slim']*s     # a slim lower face; soft: the same length with a round cheek and jaw line
    d[:,1]+=k['slim']*(.0006*g(ax-.040,.014)*g(z+.060,.015))*fr     # flat cheeks beside the mouth, no hollow or pouch under the eye
    d[:,1]+=k['slim']*(.0010*g(z+.0165,.0045)-.0016*g(z+.027,.0075))*g(ax-ex+.004,.015)*fr
    d[:,1]-=.0020*k['soft']*g(ax-.036,.016)*g(z+.052,.020)*fr                        # and some fullness in the cheeks
    d[:,1]+=.0012*k['brow']*g(ax-.022,.018)*g(z-.016,.008)*fr                        # a softer brow ridge
    return V+d
