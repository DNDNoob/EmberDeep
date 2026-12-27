#!/bin/sh
# Builds one person's two model files, models/npc-NAME.glb and npc-NAME-far.glb. Usage: GNM_HEAD_NPZ=... GNM_REPO=... PY=python tools/npc-base/ari/build.sh aritea|ezonai WORK_DIR   (about 6 minutes)
# Needs what ../people/build.sh needs. Any stage can be rerun by hand: each only reads w/ in the work folder.
set -e
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$here/../../.." && pwd); export NPC=$1 OMP_NUM_THREADS=2; mkdir -p "$2/w"; cd "$2"; PY=${PY:-python}
[ "$1" = aritea ] && parts="gown skirt" || parts="tunic tail trousers"
$PY "$here/s1_body.py"
for p in $parts; do $PY "$here/s3_cloth.py" $p & done; wait
$PY "$here/s4_wear.py"; $PY "$here/s4h_hair.py"; $PY "$here/s5_paint.py" ao
$PY "$here/s5_paint.py" skin & $PY "$here/s5_paint.py" cloth & $PY "$here/s5_paint.py" eye misc hair & wait
$PY "$here/s6_export.py" "$PWD/npc-$1.glb" & FAR=1 $PY "$here/s6_export.py" "$PWD/npc-$1-far.glb" & wait
"$here/../people/pack.sh" npc-$1.glb "$repo/models/npc-$1.glb" 2048; "$here/../people/pack.sh" npc-$1-far.glb "$repo/models/npc-$1-far.glb" 512
