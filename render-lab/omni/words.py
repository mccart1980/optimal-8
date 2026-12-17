"""Put the app's own instructions on a Google clip: words.py <clip.mp4> <exercise id> <out.mp4> [font folder]

The words go in a dark panel added BELOW the picture, so they never cover his hands, feet or the floor: the move's name
for the whole clip, and each line of prompts.json "words" for its camera segment (the clip's length shared equally).
Sizes are set so the words are at least 14 points tall on a phone showing the clip full width (a 1920-pixel clip shown
about 390 points wide: 72-pixel words). Lines wrap to two rows at most. Google never draws the words: these are exact.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
clip, eid, out = sys.argv[1], sys.argv[2], sys.argv[3]
fonts = sys.argv[4] if len(sys.argv) > 4 else "/usr/share/fonts/opentype/inter"
P = json.load(open(os.path.join(LAB, "omni", "prompts.json")))
m = P["moves"][eid]
probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                                   "-show_entries", "format=duration", "-of", "json", clip], capture_output=True, text=True).stdout)
W, H = probe["streams"][0]["width"], probe["streams"][0]["height"]; dur = float(probe["format"]["duration"])
k = W / 1920.0
title_font = ImageFont.truetype(os.path.join(fonts, "Inter-ExtraBold.otf"), int(64 * k))
line_font = ImageFont.truetype(os.path.join(fonts, "Inter-SemiBold.otf"), int(72 * k))
pad, maxw = int(56 * k), W - int(2 * 56 * k)


def wrap(text, font, width):
    words, rows, row = text.split(), [], ""
    for w in words:
        t = (row + " " + w).strip()
        if font.getlength(t) <= width or not row:
            row = t
        else:
            rows.append(row); row = w
    rows.append(row)
    if len(rows) > 2:
        sys.exit(f"'{text}' needs more than two rows at this size: shorten it")
    return rows


tmp = tempfile.mkdtemp(prefix="words-")
lines = m["words"]; seg = dur / len(lines); pngs = []
lh = int(72 * k * 1.25); top = int(34 * k); name_h = int(64 * k * 1.2)
PH = top + name_h + int(14 * k) + 2 * lh + top; PH += PH % 2          # panel height: the name and two rows of words
for i, text in enumerate(lines):
    im = Image.new("RGBA", (W, PH), (8, 9, 11, 255)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, int(4 * k)], fill=(255, 112, 96, 255))       # a thin coral line where the picture ends
    d.text((pad, top), m["name"].upper(), font=title_font, fill=(255, 112, 96, 255))
    rows = wrap(text, line_font, maxw); y = top + name_h + int(14 * k)
    for r in rows:
        d.text((pad, y), r, font=line_font, fill=(255, 255, 255, 255)); y += lh
    path = os.path.join(tmp, f"w{i}.png"); im.save(path); pngs.append(path)

cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", clip]
for p in pngs:
    cmd += ["-loop", "1", "-t", f"{dur:.3f}", "-i", p]
chain = [f"[0:v]pad={W}:{H + PH}:0:0:color=0x08090b[b]"]; last = "b"
for i in range(len(pngs)):
    a, b = i * seg, (i + 1) * seg if i < len(pngs) - 1 else dur + 1
    nxt = f"v{i}"
    chain.append(f"[{last}][{i + 1}:v]overlay=0:{H}:enable='between(t,{a:.3f},{b:.3f})':shortest=1[{nxt}]"); last = nxt
cmd += ["-filter_complex", ";".join(chain), "-map", f"[{last}]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", "-t", f"{dur:.3f}", out]
subprocess.run(cmd, check=True)
print(out, f"{W}x{H + PH}", f"{dur:.1f} s", f"{len(lines)} lines")
