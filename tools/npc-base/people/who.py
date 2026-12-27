# Who is being built: NPC=ossi (the default) or NPC=teb. Everything that differs from person to person and fits in a table is here; what doesn't
# (a braid or a beard, an apron or a stole) is a branch on TEB in the stage that makes it.
import os
NPC=os.environ.get('NPC','ossi');TEB=NPC=='teb'
WHO=dict(
  ossi=dict(out='npc-woman',identity='gnm-woman-identity.json',wear=('robe','tunic','skirt','apron','tails','drape'),
    body=dict(gender=0.0,age=0.62,muscle=0.45,weight=0.66,proportions=0.62,height=0.42,african=0.3,asian=0.2,caucasian=0.5)),
  teb=dict(out='npc-man',identity='gnm-old-man-identity.json',wear=('robe','tunic','skirt','stole','tails'),
    body=dict(gender=1.0,age=0.80,muscle=0.42,weight=0.52,proportions=0.55,height=0.50,african=0.3,asian=0.15,caucasian=0.55)))[NPC]
NECK=1.3144   # every body is scaled so its neck joint stands this high, the height the clothes are cut for; the game scales the person back up
