# Where Teb's beard grows and how long, by place on the face (meters from the point between the eyes: x to his left, y back, z up). Shared by the locks and the paint.
import numpy as np
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def grows(r):
    """meters inside the beard's outline; below 0 is bare skin"""
    ax,y,z=np.abs(r[...,0]),r[...,1],r[...,2]
    wav=.0014*np.sin(y*310+1)+.0010*np.sin(y*730+ax*200)
    top=np.interp(y,[-.022,-.010,.004,.022,.040,.055,.064],[-.062,-.0585,-.0530,-.0440,-.0300,-.0080,.020])+wav-z      # the cheek's line, up into the sideburn
    back=np.where(z>-.074,.0655,.0655+.5*np.clip(-.074-z,0,.03))+.4*wav-y                                                 # in front of the ear, then back along the jaw
    low=z+.1310-.42*np.clip(y-.024,0,.06)-wav                                                                                    # the throat
    side=np.minimum(np.minimum(top,back),low)
    m=np.minimum(np.minimum(-.0515-z,.034-ax),np.where(y<-.008,1,-1))                                                      # the upper lip
    side=np.where((ax<.0275)&(z>-.0800)&(y<-.012),np.minimum(side,-.0800-z),side)                                       # not across the mouth
    return np.maximum(side,np.minimum(m,z+.0690))
def length(r):
    ax,y,z=np.abs(r[...,0]),r[...,1],r[...,2]
    L=.017+.020*sm(-.045,-.095,z)+.034*np.exp(-(ax/.026)**2)*sm(-.080,-.104,z);return L*(1-.30*sm(.045,.070,y))*(1-.25*sm(-.122,-.134,z))
