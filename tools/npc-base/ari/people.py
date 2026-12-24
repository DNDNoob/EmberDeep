# The two people from Andrew's novel: what differs between them, in one place. NPC=aritea or ezonai picks one for every stage.
import os
ME=os.environ.get('NPC','aritea')
PEOPLE=dict(
  # a sixteen-year-old princess: angular face, long straight blonde hair, soft purple eyes, a red gown with white blossoms and a woven hem
  aritea=dict(
    macros=dict(gender=0.0,cupsize=0.12,firmness=0.5,age=0.44,muscle=0.42,weight=0.42,proportions=0.55,height=0.61,african=0.0,asian=0.08,caucasian=0.92),
    gnm=dict(gender=0,ethnicity=(0,0,1,0),fem=1.0,nose=.0220),
    young=dict(eyes=.21,short=.050,jaw=.085,nose=.04,tip=1.,mouth=-.07,lips=.35,cheek=0.,brow=1.,slim=.95,soft=1.75,narrow=.065,ears=.22),smile=0.08,
    garments=('gown','skirt'),waist=1.095,
    # linear colors
    hair=(0.42,0.27,0.115),brow=(0.21,0.125,0.055),iris=(0.215,0.130,0.350),iris_glow=(0.160,0.110,0.240),
    skin=0xe8ba9a,freckles=0.05,blush=0.42,
    dyes=dict(gown=0x741419,skirt=0x741419)),
  # a seventeen-year-old from the Maja Mountains: plain face, freckles, short curly ruddy brown hair, green eyes, linen and leather
  ezonai=dict(
    macros=dict(gender=1.0,age=0.46,muscle=0.52,weight=0.42,proportions=0.55,height=0.60,african=0.0,asian=0.12,caucasian=0.88),
    gnm=dict(gender=1,ethnicity=(0,0,1,0),fem=0.0,nose=.0285),
    young=dict(eyes=.045,short=.030,jaw=.060,nose=.09,tip=.6,mouth=.08,lips=.3,cheek=.6,brow=.3,slim=0.,soft=0.,narrow=0.,ears=0.),smile=0.03,
    garments=('tunic','tail','trousers'),waist=1.105,
    hair=(0.200,0.066,0.024),brow=(0.120,0.046,0.020),iris=(0.085,0.165,0.060),iris_glow=(0.090,0.110,0.030),
    skin=0xdba888,freckles=0.55,blush=0.45,
    dyes=dict(tunic=0xb9a888,trousers=0x4a2c1b)))
P_=PEOPLE[ME]

def hair_field(r,z_shift=0.):
    """how far inside the hairline a place on the head is, in meters (r: from the midpoint of the eyes; x across, y back, z up)"""
    import numpy as np
    H=dict(aritea=([-.03,-.008,.004,.016,.030,.042,.050,.058,.075,.098,.112,.125,.2],[.069,.061,.047,.031,.009,-.018,-.034,-.010,-.006,-.030,-.070,-.092,-.096]),
           ezonai=([-.03,-.010,.002,.016,.028,.038,.046,.056,.070,.098,.112,.125,.2],[.060,.058,.054,.044,.030,.014,-.020,-.024,-.010,-.030,-.066,-.082,-.086]))[ME]
    x,y,z=np.abs(r[...,0]),r[...,1],r[...,2];return z+.0022*np.sin(x*310+z*120)+.0012*np.sin(y*520+1)-np.interp(y,*H)
