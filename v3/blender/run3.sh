#!/bin/bash
cd /home/claude/v3/blender
python3 scene2.py orbit 0 48 1280 720 16 2>&1 | grep --line-buffered -E "FRAME|rror|Traceback"
for s in hero_dusk aerial podium crown; do python3 scene2.py still:$s 0 1 1920 1080 28 2>&1 | grep --line-buffered -E "STILL|rror"; done
python3 scene2.py build 0 40 1280 720 16 2>&1 | grep --line-buffered -E "FRAME|rror|Traceback"
python3 scene2.py descent 0 32 1280 720 16 2>&1 | grep --line-buffered -E "FRAME|rror|Traceback"
echo ALLDONE
