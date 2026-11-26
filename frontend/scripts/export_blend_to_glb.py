"""Headless Blender export:  .blend -> .glb

Usage (from the project root):
  blender -b path/to/character.blend --python frontend/scripts/export_blend_to_glb.py -- frontend/public/models/characters/default.glb
"""
import sys
import bpy

argv = sys.argv
args = argv[argv.index("--") + 1:] if "--" in argv else []
out = args[0] if args else "default.glb"

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",   # single self-contained file
    export_apply=True,     # apply modifiers
    export_yup=True,       # Three.js uses Y-up
    export_animations=True,
)
print("Exported", out)
