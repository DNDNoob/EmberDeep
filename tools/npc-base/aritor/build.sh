#!/bin/sh
# Builds one townsperson's two model files, models/npc-aritor-NAME.glb (full) and npc-aritor-NAME-crowd.glb (both light copies).
# Usage: GNM_HEAD_NPZ=... GNM_REPO=... PY=python tools/npc-base/aritor/build.sh carter|merchant|weaver|matron WORK_DIR   (about 6 minutes)
# Needs what ../people/build.sh needs. Any stage can be rerun by hand: each only reads w/ in the work folder.
set -e
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$here/../../.." && pwd); export NPC=$1 OMP_NUM_THREADS=2; mkdir -p "$2/w"; cd "$2"; PY=${PY:-python}
T=${GLTF_TRANSFORM:-npx @gltf-transform/cli@4}
case $1 in carter|merchant) parts="tunic tail trousers";; *) parts="gown skirt";; esac
[ -f "$here/faces.json" ] || $PY "$here/faces.py"
$PY "$here/s1_body.py"
for p in $parts; do $PY "$here/s3_cloth.py" $p & done; wait
$PY "$here/s3b_over.py"; $PY "$here/s4_wear.py"; $PY "$here/s4h_hair.py"; $PY "$here/s5_paint.py" ao
$PY "$here/s5_paint.py" skin & $PY "$here/s5_paint.py" cloth & $PY "$here/s5_paint.py" eye misc hair & wait
$PY "$here/s6_export.py" "$PWD/full.glb"; $PY "$here/s7_crowd.py" "$PWD/crowd.glb"
"$here/../people/pack.sh" full.glb "$repo/models/npc-aritor-$1.glb" 2048
$T dedup crowd.glb a.glb; $T webp a.glb b.glb --quality 88; $T weld b.glb c.glb; $T meshopt c.glb "$repo/models/npc-aritor-$1-crowd.glb" --quantization-volume scene; rm a.glb b.glb c.glb
