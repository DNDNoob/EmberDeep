#!/bin/sh
# Builds one person's two model files. Usage: NPC=ossi|teb GNM_HEAD_NPZ=... GNM_REPO=... PY=python tools/npc-base/people/build.sh WORK_DIR
# About 6 minutes each; every person needs a WORK_DIR of their own. Needs bpy, numpy, scipy and pillow for PY, MPFB 2 set up as
# docs/npc-base.md says, and npx.
set -e
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$here/../../.." && pwd); mkdir -p "$1/w"; cd "$1"; PY=${PY:-python}; export NPC=${NPC:-ossi}
$PY "$here/s1_body.py"; $PY "$here/s2_join.py"
for p in robe tunic skirt; do $PY "$here/s3_drape.py" $p & done; wait
if [ $NPC = teb ]; then out=npc-man; over="stole tails"; else out=npc-woman; over="apron tails drape"; fi
for p in $over; do $PY "$here/s3b_overlays.py" $p; done
$PY "$here/s4_wear.py"; $PY "$here/s4h_hair.py"; [ $NPC = teb ] && $PY "$here/s4t_beard.py"
$PY "$here/s5_paint.py" ao misc; for p in skin eye cloth hair; do $PY "$here/s5_paint.py" $p & done; wait
$PY "$here/s6_export.py" "$PWD/$out.glb"; FAR=1 $PY "$here/s6_export.py" "$PWD/$out-far.glb"
"$here/pack.sh" $out.glb "$repo/models/$out.glb" 2048; "$here/pack.sh" $out-far.glb "$repo/models/$out-far.glb" 512
