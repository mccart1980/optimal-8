#!/usr/bin/env bash
# STUDIO RENDER LAB — runs on a rented GPU machine (render-lab/gpu/README.md), then the machine deletes itself.
#
# Everything comes from the studio-render-lab branch: it films the exercises it's given on the NVIDIA card with
# OptiX, at the batch's quality and frame rate, checks the films, makes the rotatable 3D files, and pushes the
# results back to the branch. When this script ends, for any reason, the machine is terminated (the pod is
# created with restarts NEVER and terminateOnExit), so nothing is left running or billing.
set -euo pipefail
: "${REPO:?}" "${BRANCH:?}" "${GH_TOKEN:?}" "${EXERCISES:?}" "${PART:=1}"
T0=$(date +%s)
say() { echo "[pod $(( $(date +%s) - T0 ))s] $*"; }
# everything this machine prints is kept, and if the script stops early the log is pushed to the branch
# (render-lab/output/gpu/part-N/FAILED.txt), so a failed machine always says why
exec > >(tee -a /root/pod.log) 2>&1
on_exit() {
  local code=$?
  [ "$code" = 0 ] && return
  local dir=/root/repo; [ -d "$dir/.git" ] || dir=/root/boot
  [ -d "$dir/.git" ] || return
  cd "$dir"
  git config user.name "studio-render-lab (GPU)"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
  local out="render-lab/output/gpu/part-$PART"; mkdir -p "$out"
  { echo "GPU part $PART stopped with code $code, $(date -u)"; echo; tail -n 300 /root/pod.log
    for f in render-lab/build/frames/*/log.txt; do [ -f "$f" ] && { echo; echo "== $f"; tail -n 120 "$f"; }; done; } > "$out/FAILED.txt" 2>/dev/null || true
  git add "$out/FAILED.txt" && git commit -q -m "Studio render lab: GPU part $PART stopped early, its log [skip ci]" || true
  for i in 1 2 3; do git pull -q --rebase --autostash origin "$BRANCH" && git push -q origin "HEAD:$BRANCH" && break; sleep 5; done
}
trap on_exit EXIT

say "setting up"
export DEBIAN_FRONTEND=noninteractive
for i in 1 2 3 4; do
  apt-get update -qq && apt-get install -y -qq --no-install-recommends git curl ca-certificates xz-utils ffmpeg python3 python3-numpy python3-pil \
    libxi6 libxxf86vm1 libxfixes3 libxrender1 libgl1 libegl1 libsm6 libxkbcommon0 libxkbcommon-x11-0 \
    libx11-6 libxext6 libgomp1 libfontconfig1 libfreetype6 libdbus-1-3 > /tmp/apt2.log 2>&1 && break
  say "packages, try $i failed: $(tail -2 /tmp/apt2.log)"; sleep $((i * 10))
done
say "python $(python3 --version 2>&1), numpy $(python3 -c 'import numpy;print(numpy.__version__)')"
curl -fsSL https://nodejs.org/dist/v22.11.0/node-v22.11.0-linux-x64.tar.xz | tar -xJ -C /opt
export PATH="/opt/node-v22.11.0-linux-x64/bin:$PATH"

cd /root
rm -rf repo
git clone -q --depth 1 -b "$BRANCH" "https://x-access-token:${GH_TOKEN}@github.com/${REPO}.git" repo
cd repo
git config user.name "studio-render-lab (GPU)"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

# this machine's share of the batch, at the GPU batch's quality and frame rate
python3 - <<PY
import json
g = json.load(open("render-lab/gpu-batch.json"))
json.dump({"quality": g.get("quality", "final"), "fps": g.get("fps", 30), "exercises": "${EXERCISES}".split(",")}, open("render-lab/batch.json", "w"))
PY
python3 render-lab/tools/plan.py

if [ "${DIAG:-0}" = 1 ]; then   # a look at why CUDA won't start on some hosts, nothing filmed
  say "DIAG devices: $(ls -la /dev/nvidia* 2>&1 | tr '\n' ';')"
  say "DIAG env: $(env | grep -iE 'nvidia|cuda' | tr '\n' ';')"
  say "DIAG smi: $(nvidia-smi --query-gpu=name,driver_version,compute_mode --format=csv,noheader 2>&1)"
  say "DIAG libs: $(ldconfig -p | grep -E 'libcuda|libnvidia-ml|libnvoptix' | tr '\n' ';')"
  cat > /tmp/cuinit.py <<'PY'
import ctypes, os, sys
c = ctypes.CDLL("libcuda.so.1")
n = ctypes.c_int(); r = c.cuInit(0); c.cuDeviceGetCount(ctypes.byref(n))
print(sys.argv[1], "cuInit", r, "devices", n.value)
PY
  for v in "as-is" "CUDA_VISIBLE_DEVICES=0" "CUDA_DEVICE_ORDER=PCI_BUS_ID" "NVIDIA_VISIBLE_DEVICES=all" "CUDA_DISABLE_PERF_BOOST=1"; do
    if [ "$v" = as-is ]; then python3 /tmp/cuinit.py "$v" 2>&1; else env "$v" python3 /tmp/cuinit.py "$v" 2>&1; fi
  done | while read -r l; do say "DIAG $l"; done
  say "DIAG gpus: $(ls /proc/driver/nvidia/gpus/ 2>&1); $(cat /proc/driver/nvidia/gpus/*/information 2>&1 | tr '\n' ';' | head -c 400)"
  say "DIAG smi-q: $(nvidia-smi -q 2>&1 | grep -iE 'persistence|MIG M|compute mode|bus id|GSP|addressing' | tr -s ' ' | tr '\n' ';' | head -c 600)"
  say "DIAG dmesg-free hints: $(ls -la /dev/nvidia-caps 2>&1 | tr '\n' ';'); id: $(id)"
  say "DIAG uvm: $(cat /proc/driver/nvidia/version 2>&1 | head -1); $(ls /proc/driver/nvidia/ 2>&1 | tr '\n' ' ')"
  say "done"; exit 0
fi
V=$(python3 render-lab/tools/blender_version.py)          # the same Blender as the free machines (render-lab/blender.json)
say "fetching Blender $V"
mkdir -p /opt/blender
for U in "https://download.blender.org/release/Blender${V%.*}/blender-${V}-linux-x64.tar.xz" \
         "https://mirrors.ocf.berkeley.edu/blender/release/Blender${V%.*}/blender-${V}-linux-x64.tar.xz" \
         "https://mirror.clarkson.edu/blender/release/Blender${V%.*}/blender-${V}-linux-x64.tar.xz" \
         "https://ftp.halifax.rwth-aachen.de/blender/release/Blender${V%.*}/blender-${V}-linux-x64.tar.xz"; do
  # blender.org sometimes refuses a machine (403): the official mirrors have the same file
  if curl -fsSL --retry 2 "$U" -o /tmp/blender.tar.xz; then break; fi
  say "Blender download refused at $U; trying the next mirror"
done
tar -xJf /tmp/blender.tar.xz -C /opt/blender --strip-components=1 && rm -f /tmp/blender.tar.xz
nvidia-smi --query-gpu=name,driver_version --format=csv,noheader || true
/opt/blender/blender --version | head -1
# the card must work before any time is spent on it: Blender has to see it, by OptiX or else CUDA, as render.py uses it
# (a host with a broken driver says "CUDA cuInit: Unknown error" and films nothing); if not, the machine stops at once
# and the runner rents another
DEV=$(/opt/blender/blender -b --factory-startup -noaudio --python-expr "
import bpy
p = bpy.context.preferences.addons['cycles'].preferences
found = []
for kind in ('OPTIX', 'CUDA'):
    try:
        p.compute_device_type = kind; p.get_devices()
        found += [kind + ' ' + d.name for d in p.devices if d.type == kind]
    except Exception as e:
        print('device check', kind, e)
print('CARD-DEVICES:' + ', '.join(found))
" 2>&1 | tee /root/devices.log | grep -o 'CARD-DEVICES:.*' || true)
say "graphics card for Blender: ${DEV#CARD-DEVICES:}"
if [ -z "${DEV#CARD-DEVICES:}" ]; then say "GPU NOT USABLE: Blender sees no NVIDIA card here ($(grep -iE 'cuda|optix|error' /root/devices.log | head -3 | tr '\n' ' '); driver libraries: $(ldconfig -p | grep -oE 'libcuda[^ ]*|libnvoptix[^ ]*' | sort -u | tr '\n' ' '))"; exit 3; fi

QUALITY=$(python3 -c "import json;print(json.load(open('render-lab/build/plan.json'))['quality'])")
OUT="render-lab/output/gpu/part-$PART"
rm -rf "$OUT"; mkdir -p "$OUT/logs" render-lab/output/films render-lab/output/3d render-lab/build/frames

# put what's done so far on the branch: after every exercise, so a machine stopped early never loses finished films
push_results() {
  git add render-lab/output
  git commit -q -m "Studio render lab: GPU films, part $PART: $1 [skip ci]" || true
  pushed=0
  for i in 1 2 3 4 5 6; do git pull -q --rebase --autostash origin "$BRANCH" && git push -q origin "HEAD:$BRANCH" && { pushed=1; break; }; sleep $((i * 5)); done
  if [ "$pushed" = 0 ]; then   # never lose paid films: they go on a branch of their own, which needs no merging
    keep="gpu-films-part-$PART-$(date -u +%Y%m%d%H%M%S)"
    git push -q origin "HEAD:refs/heads/$keep" && say "the branch was busy: films kept on branch $keep" || say "could not push the films"
  fi
}

# a note on the branch that this machine is filming, so its progress shows before its first film lands
echo "GPU part $PART: filming $EXERCISES since $(date -u), on $(nvidia-smi --query-gpu=name,driver_version --format=csv,noheader 2>/dev/null)" > "$OUT/STARTED.txt"
push_results "started"

for ID in ${EXERCISES//,/ }; do
  say "filming $ID"
  mkdir -p "render-lab/build/frames/$ID"
  /opt/blender/blender -b --factory-startup -noaudio -P render-lab/blender/render.py -- \
    --motion "render-lab/build/motion/$ID.json" --out "render-lab/build/frames/$ID" --first 0 --last -1 --quality "$QUALITY" --device OPTIX \
    2>&1 | tee "render-lab/build/frames/$ID/log.txt" | grep -E "^\[lab\]|Error|Traceback|OPTIX|CUDA|device" || true
  MADE=$(ls render-lab/build/frames/$ID/*.png 2>/dev/null | wc -l)
  say "$ID: $MADE frames made; joining and checking"
  if [ "$MADE" = 0 ]; then say "GPU NOT USABLE: no frames made for $ID"; exit 3; fi
  # this exercise alone: joined, checked, its 3D made, and on the branch before the next is filmed
  python3 - <<PY
import json
p = json.load(open("render-lab/build/plan.json"))
p["exercises"] = [e for e in p["exercises"] if e["id"] == "$ID"]
p["jobs"] = [j for j in p.get("jobs", []) if j["id"] == "$ID"]
json.dump(p, open("render-lab/build/plan-one.json", "w"))
PY
  mkdir -p "$OUT/$ID"
  python3 render-lab/tools/assemble.py render-lab/build/frames render-lab/build/plan-one.json "$OUT/$ID" || true
  python3 render-lab/tools/make_3d.py render-lab/build/motion render-lab/build/plan-one.json render-lab/output/3d "$OUT/$ID/REPORT.md" || true
  cp "render-lab/build/frames/$ID/log.txt" "$OUT/logs/$ID.txt" || true
  python3 - <<PY
import json, os, shutil, time
r = json.load(open("$OUT/$ID/report.json"))
for x in r:
    if x.get("pass"):
        for ext in (".mp4", "-sheet.jpg"):
            if os.path.exists(f"$OUT/$ID/{x['id']}{ext}"):
                shutil.copy(f"$OUT/$ID/{x['id']}{ext}", "render-lab/output/films/")
secs = time.time() - $T0
t = json.load(open("$OUT/timing.json")) if os.path.exists("$OUT/timing.json") else {"frames": 0}
t["frames"] = t["frames"] + sum(x.get("frames_expected", 0) for x in r)
t["seconds"] = round(secs); t["seconds_a_frame_overall"] = round(secs / max(t["frames"], 1), 2)
json.dump(t, open("$OUT/timing.json", "w"))
print("$ID:", "PASSED" if all(x.get("pass") for x in r) else "NOT PASSED")
PY
  rm -f render-lab/build/frames/$ID/*.png             # the film holds them now; the disk stays small
  echo "GPU part $PART: exercises $EXERCISES, $(date -u)" > "$OUT/RUN.txt"
  push_results "$ID"
done

say "done"
