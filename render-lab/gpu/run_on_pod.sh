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
apt-get update -qq
apt-get install -y -qq --no-install-recommends git curl ca-certificates xz-utils ffmpeg python3 python3-numpy python3-pil \
  libxi6 libxxf86vm1 libxfixes3 libxrender1 libgl1 libegl1 libsm6 libxkbcommon0 libxkbcommon-x11-0 > /dev/null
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

V=$(python3 render-lab/tools/blender_version.py)          # the same Blender as the free machines (render-lab/blender.json)
say "fetching Blender $V"
mkdir -p /opt/blender
curl -fsSL "https://download.blender.org/release/Blender${V%.*}/blender-${V}-linux-x64.tar.xz" | tar -xJ -C /opt/blender --strip-components=1
nvidia-smi --query-gpu=name,driver_version --format=csv,noheader || true
/opt/blender/blender --version | head -1

QUALITY=$(python3 -c "import json;print(json.load(open('render-lab/build/plan.json'))['quality'])")
mkdir -p render-lab/build/frames
for ID in ${EXERCISES//,/ }; do
  say "filming $ID"
  mkdir -p "render-lab/build/frames/$ID"
  /opt/blender/blender -b --factory-startup -noaudio -P render-lab/blender/render.py -- \
    --motion "render-lab/build/motion/$ID.json" --out "render-lab/build/frames/$ID" --first 0 --last -1 --quality "$QUALITY" --device OPTIX \
    2>&1 | tee "render-lab/build/frames/$ID/log.txt" | grep -E "^\[lab\]|Error|Traceback|OPTIX|CUDA|device" || true
  say "$ID: $(ls render-lab/build/frames/$ID/*.png 2>/dev/null | wc -l) frames made"
done

OUT="render-lab/output/gpu/part-$PART"
rm -rf "$OUT"; mkdir -p "$OUT/logs" render-lab/output/films render-lab/output/3d
say "joining and checking"
python3 render-lab/tools/assemble.py render-lab/build/frames render-lab/build/plan.json "$OUT" || true
python3 render-lab/tools/make_3d.py render-lab/build/motion render-lab/build/plan.json render-lab/output/3d "$OUT/REPORT.md" || true
for f in render-lab/build/frames/*/log.txt; do cp "$f" "$OUT/logs/$(basename "$(dirname "$f")").txt"; done
python3 - <<PY
import json, shutil, time
r = json.load(open("$OUT/report.json"))
for x in r:
    if x.get("pass"):
        for ext in (".mp4", "-sheet.jpg"):
            shutil.copy(f"$OUT/{x['id']}{ext}", "render-lab/output/films/")
secs = time.time() - $T0
frames = sum(x["frames_expected"] for x in r)
json.dump({"seconds": round(secs), "frames": frames, "seconds_a_frame_overall": round(secs / max(frames, 1), 2)}, open("$OUT/timing.json", "w"))
PY
echo "GPU part $PART: exercises $EXERCISES, $(date -u)" > "$OUT/RUN.txt"

say "putting the results on the branch"
git add render-lab/output
git commit -q -m "Studio render lab: GPU films, part $PART ($EXERCISES) [skip ci]" || true
pushed=0
for i in 1 2 3 4 5; do git pull -q --rebase --autostash origin "$BRANCH" && git push -q origin "HEAD:$BRANCH" && { pushed=1; break; }; sleep $((i * 5)); done
if [ "$pushed" = 0 ]; then   # never lose paid films: they go on a branch of their own, which needs no merging
  keep="gpu-films-part-$PART-$(date -u +%Y%m%d%H%M%S)"
  git push -q origin "HEAD:refs/heads/$keep" && say "the branch was busy: films kept on branch $keep" || say "could not push the films"
fi
say "done"
