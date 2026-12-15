"""STUDIO RENDER LAB — which Blender to use (render-lab/blender.json): the pinned version, or the newest release of
the series on download.blender.org if none is pinned yet. Prints it, e.g. 4.5.3.

python3 render-lab/tools/blender_version.py
"""
import json
import os
import re
import sys
import urllib.request

cfg = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "blender.json")))
if cfg.get("version"):
    print(cfg["version"])
    sys.exit(0)
series = cfg["series"]
html = urllib.request.urlopen(f"https://download.blender.org/release/Blender{series}/", timeout=60).read().decode()
found = set(re.findall(r"blender-(%s\.\d+)-linux-x64\.tar\.xz" % re.escape(series), html))
if not found:
    sys.exit(f"no Blender {series} release found")
print(max(found, key=lambda v: [int(x) for x in v.split(".")]))
