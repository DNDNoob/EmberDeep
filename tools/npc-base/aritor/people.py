# The four townspeople of Aritor every crowd is made from: what differs between them, in one place. NPC=carter|merchant|weaver|matron picks one.
# They are built by the stages Aritea and Ezonai were built with (../ari), changed by name (stage.py), plus what only they wear. All cloth and hair
# is painted pale, so the game can dye each person's clothes and hair; leather, wool trim and metal keep their own colors.
import os,json
ME=os.environ.get('NPC','carter')
# the bodies' own proportions only: the faces are Google's (faces.py)
KOSH=dict(african=.0,asian=.45,caucasian=.55);DARK=dict(african=.55,asian=.05,caucasian=.40)
# smile and young: read by ../ari's stages
BASE=dict(gnm={},young=dict(eyes=0,short=0,jaw=0,nose=0,tip=0,mouth=0,lips=0,cheek=0,brow=0,soft=0,slim=0,narrow=0,ears=0),smile=.05,freckles=.0,iris=(.060,.026,.010),iris_glow=(.050,.024,.008),age=0.,wide=1.)
PALE=0xcacaca
PEOPLE=dict(
  # a Koshan carter: linen shirt under a leather jerkin, leather trousers, boots. Black hair combed back, a short beard
  carter=dict(sex='m',macros=dict(gender=1.,age=.56,muscle=.60,weight=.50,proportions=.58,height=.60,**KOSH),waist=1.105,garments=('tunic','tail','trousers'),over='jerkin',
    hair=(.42,.40,.385),brow=(.030,.022,.018),skin=0xcf9d78,blush=.30,hairdo='back',age=.12,dyes=dict(tunic=PALE,trousers=0x5a3a24)),
  # a Reshavi merchant: a long sleeveless coat over shirt and trousers. Tight curls and a full short beard
  merchant=dict(sex='m',macros=dict(gender=1.,age=.66,muscle=.48,weight=.60,proportions=.52,height=.60,**DARK),waist=1.105,garments=('tunic','tail','trousers'),over='coat',
    hair=(.40,.385,.37),brow=(.022,.017,.014),skin=0x8a5a3c,blush=.18,hairdo='curls',age=.55,dyes=dict(tunic=PALE,trousers=0x4a3322)),
  # a Koshan weaver: a long, heavy wool dress with a laced front and an apron. Black hair in the traditional bun
  weaver=dict(sex='f',macros=dict(gender=0.,cupsize=.35,firmness=.5,age=.52,muscle=.45,weight=.47,proportions=.60,height=.61,**KOSH),waist=1.095,garments=('gown','skirt'),over='apron',smile=.12,
    hair=(.42,.40,.385),brow=(.030,.022,.018),skin=0xdcae8a,blush=.42,hairdo='bun',dyes=dict(gown=PALE,skirt=PALE)),
  # an older Koshan woman: a fuller dress and a wool shawl. Hair in the bun, going gray
  matron=dict(sex='f',macros=dict(gender=0.,cupsize=.45,firmness=.4,age=.68,muscle=.42,weight=.62,proportions=.50,height=.61,**KOSH),waist=1.095,garments=('gown','skirt'),over='shawl',smile=.14,wide=1.09,
    hair=(.42,.40,.385),brow=(.045,.036,.032),skin=0xcf9f7c,blush=.38,hairdo='bun',age=.85,dyes=dict(gown=PALE,skirt=PALE)))
P_={**BASE,**PEOPLE[ME]};GIRL=P_['sex']=='f'

def hair_field(r,z_shift=0.):
    """how far inside the hairline a place on the head is, in meters (r: from the midpoint of the eyes; x across, y back, z up)"""
    import numpy as np
    H=dict(back=([-.03,-.010,.002,.016,.028,.038,.046,.056,.070,.098,.112,.125,.2],[.066,.064,.060,.050,.034,.012,-.018,-.018,-.004,-.030,-.066,-.080,-.084]),
           curls=([-.03,-.010,.002,.016,.028,.038,.046,.056,.070,.098,.112,.125,.2],[.070,.068,.064,.054,.038,.018,-.018,-.020,-.006,-.030,-.066,-.080,-.084]),
           bun=([-.03,-.008,.004,.016,.030,.042,.050,.058,.075,.098,.112,.125,.2],[.064,.062,.057,.048,.030,.006,-.018,-.004,-.006,-.030,-.066,-.078,-.080]))[P_['hairdo']]
    x,y,z=np.abs(r[...,0]),r[...,1],r[...,2];return z+.0016*np.sin(x*310+z*120)+.0010*np.sin(y*520+1)-np.interp(y,*H)
