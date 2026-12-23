#!/bin/sh
# Builds models/npc-woman.glb. Usage: GNM_HEAD_NPZ=... GNM_REPO=... PY=python tools/npc-base/woman/build.sh WORK_DIR   (about 6 minutes)
# Needs bpy, numpy, scipy and pillow for PY, MPFB 2 set up as docs/npc-base.md says, and npx.
set -e
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$here/../../.." && pwd); mkdir -p "$1/w"; cd "$1"; PY=${PY:-python}
$PY "$here/s1_body.py"; $PY "$here/s2_join.py"
for p in robe tunic skirt; do $PY "$here/s3_drape.py" $p & done; wait
$PY "$here/s3b_overlays.py" apron; $PY "$here/s3b_overlays.py" tails; $PY "$here/s3b_overlays.py" drape
$PY "$here/s4_wear.py"; $PY "$here/s4h_hair.py"; $PY "$here/s5_paint.py" ao skin eye cloth misc hair
$PY "$here/s6_export.py" "$PWD/npc-woman.glb"
npx @gltf-transform/cli@4 optimize npc-woman.glb "$repo/models/npc-woman.glb" --compress meshopt --texture-compress webp \
  --texture-size 2048 --simplify false --join false --instance false --palette false --flatten false
