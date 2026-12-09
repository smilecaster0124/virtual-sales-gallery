#!/bin/bash
cd /home/claude/v3/blender
python3 scene.py orbit 0 48 1280 720 20 2>&1 | grep -E "FRAME|rror|Traceback"
python3 scene.py build 0 40 1280 720 20 2>&1 | grep -E "FRAME|rror|Traceback"
python3 scene.py descent 0 32 1280 720 20 2>&1 | grep -E "FRAME|rror|Traceback"
for s in hero_dusk aerial podium crown; do python3 scene.py still:$s 0 1 1920 1080 32 2>&1 | grep -E "STILL|rror"; done
echo ALLDONE
