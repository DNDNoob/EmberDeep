#!/bin/sh
# pack.sh IN.glb OUT.glb SIZE: textures to webp no larger than SIZE, then meshopt. One quantization grid for the whole person keeps the
# bones' bind matrices the same on every mesh, so the game can share one skeleton between them.
set -e
T=${GLTF_TRANSFORM:-npx @gltf-transform/cli@4}; t=$(mktemp -d)
$T prune "$1" $t/a.glb --keep-attributes false; $T dedup $t/a.glb $t/b.glb; $T resize $t/b.glb $t/c.glb --width "$3" --height "$3"
$T webp $t/c.glb $t/d.glb; $T weld $t/d.glb $t/e.glb; $T meshopt $t/e.glb "$2" --quantization-volume scene
rm $t/[a-e].glb; rmdir $t
