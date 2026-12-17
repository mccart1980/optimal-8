"""STUDIO RENDER LAB — rents NVIDIA GPU machines on RunPod for a batch, with hard limits on spend, and makes sure
every machine is gone at the end.

python3 render-lab/tools/gpu_pod.py run        (GitHub Actions: render-lab/gpu-batch.json, RUNPOD_API_KEY, GH_TOKEN)
python3 render-lab/tools/gpu_pod.py estimate   (what a batch would take and cost; spends nothing)
python3 render-lab/tools/gpu_pod.py cleanup    (terminates any machine this run started; safe to repeat)

Nothing is rented unless gpu-batch.json says "approved": true AND the RunPod key is in the repository's secrets.
Limits, every one enforced here, not left to the provider:
- the estimate must be under max_spend_usd before anything starts;
- a machine whose hourly price is over the most the budget allows is terminated at once;
- each machine is created to stop itself at max_minutes (RunPod's stopAt), to terminate itself when its work
  ends (restarts NEVER, terminateOnExit), and this script terminates it too, in a finally block and again in a
  separate clean-up step, so a crash, a cancelled run or a stuck machine never keeps billing;
- while waiting, the running cost is added up and every machine is terminated if it reaches max_spend_usd.
Standard library only (urllib).
"""
import json
import math
import re
import os
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.runpod.io/v2"
STATE = os.path.join(LAB, "build", "gpu-pods.json")
# planning figures (refined from each run's own timing.json): seconds a 1080 frame in the gym on an RTX 5090 with OptiX
# (an RTX 4090 takes about a third longer), and the minutes a machine spends starting (image, Blender, settling the
# motion) before its first frame. Set high on purpose: the estimate must never be under the real cost
SECONDS_A_FRAME = {"final": 6.0, "preview": 2.5, "probe": 0.8}
SETUP_MINUTES = 12.0
BOOT_LIMIT_MINUTES = 10.0      # a machine whose own work hasn't started by then is given back and replaced
LEDGER = os.path.join(LAB, "gpu", "spend.json")       # every run's spend so far, against the total budget


def cfg():
    return json.load(open(os.path.join(LAB, "gpu-batch.json")))


def api(method, path, body=None):
    key = os.environ.get("RUNPOD_API_KEY", "")
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            txt = r.read().decode()
            return r.status, (json.loads(txt) if txt.strip() else {})
    except urllib.error.HTTPError as e:
        txt = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(txt)
        except ValueError:
            return e.code, {"error": txt[:500]}


def follow_logs(pid, path, stop):
    """keeps a machine's own log (RunPod streams it: GET /v2/pods/{id}/logs, Server-Sent Events), so a machine that
    stops early always says why, even when it couldn't push anything itself"""
    key = os.environ.get("RUNPOD_API_KEY", "")
    while not stop.is_set():
        try:
            req = urllib.request.Request(API + f"/pods/{pid}/logs", headers={"Authorization": f"Bearer {key}", "Accept": "text/event-stream"})
            with urllib.request.urlopen(req, timeout=300) as r, open(path, "a") as f:
                for raw in r:
                    line = raw.decode(errors="replace").rstrip("\n")
                    if line.startswith("data:"):
                        try:
                            d = json.loads(line[5:].strip())
                            f.write(f"{d.get('ts', '')} {d.get('source', '')} {d.get('line', '')}\n")
                        except ValueError:
                            f.write(line[5:].strip() + "\n")
                        f.flush()
                    if stop.is_set():
                        break
        except Exception as e:                      # a dropped stream is picked up again until the machine is gone
            with open(path, "a") as f:
                f.write(f"[log stream: {type(e).__name__}: {str(e)[:200]}]\n")
        stop.wait(10)


def frames_in_batch(c):
    """the frames each of the GPU batch's exercises takes: from the library (render-lab/library.json) at 30 a second,
    else by running the planner's count on this machine (the export alone, a few seconds)"""
    lib = json.load(open(os.path.join(LAB, "library.json")))
    have = {e["id"]: e["frames_30"] for e in lib["exercises"]}
    if int(c.get("fps", 30)) == 30 and all(i in have for i in c["exercises"]):
        return {i: have[i] for i in c["exercises"]}
    env = dict(os.environ)
    env["LAB_COUNT_ONLY"] = "1"            # the count alone (tools/plan.py): each machine settles its own exercises
    bpath = os.path.join(LAB, "batch.json")
    keep = open(bpath).read()
    try:
        json.dump({"quality": c.get("quality", "final"), "fps": c.get("fps", 60), "exercises": c["exercises"]}, open(bpath, "w"))
        subprocess.run([sys.executable, os.path.join(LAB, "tools", "plan.py")], check=True, env=env, stdout=subprocess.DEVNULL)
        plan = json.load(open(os.path.join(LAB, "build", "plan.json")))
    finally:
        open(bpath, "w").write(keep)
    return {e["id"]: e["frames"] for e in plan["exercises"]}


def estimate(c, frames):
    pods = max(1, min(int(c.get("pods", 1)), 12, len(frames)))
    spf = SECONDS_A_FRAME.get(c.get("quality", "final"), 5.0)
    # share the exercises out so each machine has about the same number of frames
    parts = [[] for _ in range(pods)]
    load = [0] * pods
    # in the batch's own order (its first exercises are wanted first), each to the machine with the least to do so far
    for eid, n in frames.items():
        k = load.index(min(load)); parts[k].append(eid); load[k] += n
    minutes = [SETUP_MINUTES + l * spf / 60 for l in load]
    rate = float(c.get("max_rate_usd_an_hour", 0.69))
    cost = sum(m / 60 * rate for m in minutes)
    return {"pods": pods, "parts": parts, "frames": sum(frames.values()), "minutes_each": [round(m, 1) for m in minutes],
            "wall_minutes": round(max(minutes), 1), "cost_usd_at_most": round(cost, 2), "rate_usd_an_hour_at_most": rate}


def save_state(pods):
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    json.dump(pods, open(STATE, "w"))


def terminate_all(why):
    pods = json.load(open(STATE)) if os.path.exists(STATE) else []
    for p in pods:
        code, _ = api("DELETE", f"/pods/{p['id']}")
        print(f"terminated {p['id']} ({why}): HTTP {code}")
    return pods


def summary(text):
    print(text)
    s = os.environ.get("GITHUB_STEP_SUMMARY")
    if s:
        open(s, "a").write(text + "\n")


def run():
    c = cfg()
    if not c.get("approved"):
        summary("GPU batch not approved (render-lab/gpu-batch.json \"approved\" is false): nothing rented, nothing spent.")
        return 0
    if not os.environ.get("RUNPOD_API_KEY"):
        summary("No RunPod key in the repository's secrets (RUNPOD_API_KEY): nothing rented, nothing spent.")
        return 0
    frames = frames_in_batch(c)
    est = estimate(c, frames)
    cap = float(c.get("max_spend_usd", 2.5))
    max_minutes = int(c.get("max_minutes", 90))
    summary(f"GPU batch: {len(frames)} exercises, {est['frames']} frames on {est['pods']} machine(s); estimated {est['wall_minutes']} min, "
            f"at most ${est['cost_usd_at_most']} (cap ${cap}).")
    if est["cost_usd_at_most"] > cap:
        summary("Estimate is over the cap: nothing rented. Raise max_spend_usd or film fewer exercises.")
        return 1
    # the total budget: what every earlier run cost (counted at its machines' full hourly price) plus this run's cap
    ledger = json.load(open(LEDGER)) if os.path.exists(LEDGER) else {"runs": []}
    spent_before = sum(r.get("usd", 0.0) for r in ledger["runs"])
    total = float(c.get("total_budget_usd", 25.0))
    if spent_before + cap > total:
        summary(f"Spent so far ${spent_before:.2f}; this run's cap ${cap:.2f} would pass the total budget ${total:.2f}: nothing rented.")
        return 1
    max_minutes = min(max_minutes, 330)
    rate_cap = cap / (max_minutes / 60) / est["pods"]          # the most an hour each machine may cost and stay under the cap
    stop_at = (datetime.now(timezone.utc) + timedelta(minutes=max_minutes)).strftime("%Y-%m-%dT%H:%M:%SZ")
    repo, branch = os.environ["GITHUB_REPOSITORY"], os.environ.get("BRANCH", "studio-render-lab")
    boot = ("set -e; export DEBIAN_FRONTEND=noninteractive; echo '[boot] getting git'; "
            "for i in 1 2 3 4; do apt-get update -q && apt-get install -y -q --no-install-recommends git ca-certificates > /tmp/apt.log 2>&1 && break; "
            "echo \"[boot] apt try $i failed: $(tail -3 /tmp/apt.log)\"; sleep $((i * 10)); done; command -v git > /dev/null; "
            "git clone -q --depth 1 -b \"$BRANCH\" \"https://x-access-token:${GH_TOKEN}@github.com/${REPO}.git\" /root/boot; "
            "bash /root/boot/render-lab/gpu/run_on_pod.sh")
    pods = []
    stops = []
    started = time.time()
    gpus_ = c.get("gpus") or [c.get("gpu", "NVIDIA GeForce RTX 5090")]
    clouds_ = c.get("clouds") or [c.get("cloud", "COMMUNITY")]
    # every card in the cheaper community cloud first, then the secure cloud ("cloud_first"), or each card in both clouds in turn
    choices = ([(g_, cl) for cl in clouds_ for g_ in gpus_] if c.get("cloud_first") else [(g_, cl) for g_ in gpus_ for cl in clouds_])

    def rent(i, part, tries=0):
        """a machine for part i: the first of the batch's cards and clouds RunPod has free right now (5090s sell out);
        a replacement starts from a different choice, so it lands on a different host"""
        pod, code = {}, 0
        for g_, cl in choices[tries % len(choices):] + choices[:tries % len(choices)]:
            gpu = {"id": g_, "count": 1}
            rtx50 = bool(re.search(r"(^|\s)50[0-9]0", g_))
            if c.get("allowed_cuda"):
                # hosts whose driver Blender can start CUDA on: on 16-17 December every host with a CUDA 13 driver (580 and
                # later) failed "cuInit: Unknown error" inside the container, while a 4090 on driver 560 (CUDA 12.6) filmed;
                # an RTX 50 card needs CUDA 12.8 or later
                gpu["allowedCudaVersions"] = [v for v in c["allowed_cuda"] if not rtx50 or tuple(map(int, v.split("."))) >= (12, 8)]
            elif c.get("min_cuda") and rtx50:
                gpu["minCudaVersion"] = c["min_cuda"]            # an RTX 50 card needs a host driver for CUDA 12.8 or later
            body = {"name": f"optimal8-studio-{i}", "image": c.get("image", "nvidia/cuda:12.8.1-runtime-ubuntu22.04"),
                    "gpu": gpu, "cloud": cl, "disk": 40,
                    "env": dict({"REPO": repo, "BRANCH": branch, "GH_TOKEN": os.environ["GH_TOKEN"], "EXERCISES": ",".join(part), "PART": str(i),
                                 "DIAG": "1" if c.get("diag") else "0"},
                                **({"NVIDIA_DRIVER_CAPABILITIES": c["driver_capabilities"]} if c.get("driver_capabilities") else {})),
                    "entrypoint": ["bash", "-c"], "cmd": [boot], "restarts": {"policy": "NEVER", "terminateOnExit": True}, "stopAt": stop_at}
            code, pod = api("POST", "/pods", body)
            if code in (200, 201) and "id" in pod:
                if float(pod.get("cost") or 0) > rate_cap:     # dearer than the cap allows: given back at once, the next choice tried
                    api("DELETE", f"/pods/{pod['id']}")
                    print(f"machine {i}: {g_} ({cl.lower()} cloud) at ${pod.get('cost')}/hour is over the ${rate_cap:.2f}/hour cap: given back")
                    code, pod = 0, {}
                    continue
                print(f"machine {i}: {g_} ({cl.lower()} cloud)")
                break
            print(f"machine {i}: no {g_} in the {cl.lower()} cloud just now (HTTP {code})")
        if code not in (200, 201) or "id" not in pod:
            summary(f"RunPod had no machine for part {i} ({','.join(part)}): HTTP {code} {json.dumps(pod)[:300]}")
            return None
        logs = os.path.join(LAB, "output", "gpu", f"podlog-part{i}.txt")
        os.makedirs(os.path.dirname(logs), exist_ok=True)
        open(logs, "a").write(f"machine {i}: {pod['id']}, {','.join(part)}, started {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}\n")
        rec = {"id": pod["id"], "part": i, "cost": float(pod.get("cost") or 0), "exercises": part, "born": (time.time() - started) / 60,
               "tries": tries, "log": logs, "log_from": os.path.getsize(logs)}
        pods.append(rec)
        save_state(pods)
        stops.append(threading.Event())
        threading.Thread(target=follow_logs, args=(pod["id"], logs, stops[-1]), daemon=True).start()
        print(f"machine {i}: {pod['id']} at ${pod.get('cost')}/hour for {','.join(part)}")
        return rec

    try:
        waiting = []                    # parts RunPod had no machine for yet: asked again every 5 minutes while there's time
        for i, part in enumerate(est["parts"], 1):
            if rent(i, part) is None:
                waiting.append((i, part))
        live = {p["id"] for p in pods}
        spent = 0.0
        last_ask = time.time()
        wait_limit = float(c.get("wait_for_machines_minutes", 0))
        if not pods and not wait_limit:
            summary("RunPod had no machine free for any part: nothing rented, nothing spent.")
            return 1
        while live or (waiting and (time.time() - started) / 60 < min(wait_limit, max_minutes - 60)):
            time.sleep(30)
            mins = (time.time() - started) / 60
            if waiting and time.time() - last_ask > 300 and mins < max_minutes - 60:
                last_ask = time.time()
                still = []
                for i, part in waiting:
                    new = rent(i, part)
                    if new:
                        live.add(new["id"])
                    else:
                        still.append((i, part))
                waiting = still
                if waiting:
                    print(f"{mins:.0f} min: still no machine for {len(waiting)} part(s); asking again in 5 minutes")
            spent = sum(p["cost"] * (p.get("ended", mins) - p.get("born", 0)) for p in pods) / 60      # each machine bills until it ends
            # the start-up watchdog: a machine whose container never starts (its host can't pull the image, as happened
            # twice on 16 December: 90 minutes billed, nothing filmed) is given back and a replacement rented elsewhere
            for p in list(pods):
                if p["id"] not in live:
                    continue
                txt = ""
                if os.path.exists(p["log"]):
                    with open(p["log"], errors="replace") as f:
                        f.seek(p.get("log_from", 0)); txt = f.read()
                running = any(ln.split(" ", 2)[1:2] == ["container"] for ln in txt.splitlines())
                pull_errors = txt.count("error creating container") + txt.count("error pulling image")
                age = mins - p.get("born", 0)
                if not running and (pull_errors >= 6 or age > BOOT_LIMIT_MINUTES):
                    api("DELETE", f"/pods/{p['id']}")
                    live.discard(p["id"]); p["ended"] = mins
                    print(f"machine {p['part']} ({p['id']}) never started its work after {age:.1f} min ({pull_errors} image errors): given back")
                    if p.get("tries", 0) < 3 and mins < max_minutes - 30:
                        new = rent(p["part"], p["exercises"], p.get("tries", 0) + 1)
                        if new:
                            live.add(new["id"])
            for p in pods:
                if p["id"] not in live:
                    continue
                code, info = api("GET", f"/pods/{p['id']}")
                status = info.get("status") if code == 200 else ("TERMINATED" if code == 404 else "UNKNOWN")
                if status in ("EXITED", "TERMINATED", "ERROR"):
                    live.discard(p["id"]); p["ended"] = mins; print(f"machine {p['part']} finished: {status} after {mins:.1f} min")
                    print("  what RunPod says about it: " + json.dumps(info)[:1500])
                    # a machine whose card turned out unusable stops itself at once: another is rented for its part
                    tail = ""
                    if os.path.exists(p["log"]):
                        with open(p["log"], errors="replace") as f:
                            f.seek(p.get("log_from", 0)); tail = f.read()
                    if ("GPU NOT USABLE" in tail or "] done" not in tail) and p.get("tries", 0) < 3 and mins < max_minutes - 30:
                        print(f"machine {p['part']}: it stopped before its work was done ({'card unusable' if 'GPU NOT USABLE' in tail else 'see its log'}); renting another")
                        new = rent(p["part"], p["exercises"], p.get("tries", 0) + 1)
                        if new:
                            live.add(new["id"])
            if spent >= cap:
                summary(f"Spend reached the cap (${spent:.2f}): every machine terminated.")
                return 1
            if mins > max_minutes + 5:
                summary(f"Ran past {max_minutes} minutes: every machine terminated.")
                return 1
        summary(f"All machines finished in {(time.time() - started) / 60:.1f} min; about ${spent:.2f} spent (RunPod's own bill is the exact figure).")
        return 0
    finally:
        time.sleep(5)
        for e in stops:
            e.set()
        for p in pods:                              # the last of each machine's own log, here too
            logs = os.path.join(LAB, "output", "gpu", f"podlog-part{p['part']}.txt")
            if os.path.exists(logs):
                tail = open(logs, errors="replace").read().splitlines()[-80:]
                print(f"---- machine {p['part']}'s log, last {len(tail)} lines ----"); print("\n".join(tail))
        terminate_all("the run is over")
        if pods:
            mins = (time.time() - started) / 60 + 1.0            # a minute more than measured, to stay on the safe side
            usd = round(sum(p["cost"] * (p.get("ended", mins) - p.get("born", 0) + 1.0) for p in pods) / 60, 3)
            ledger = json.load(open(LEDGER)) if os.path.exists(LEDGER) else {"runs": []}
            ledger["runs"].append({"when": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "machines": len(pods),
                                   "minutes": round(mins, 1), "usd": usd, "exercises": [e for p in pods for e in p["exercises"]]})
            ledger["total_usd"] = round(sum(r["usd"] for r in ledger["runs"]), 3)
            os.makedirs(os.path.dirname(LEDGER), exist_ok=True)
            json.dump(ledger, open(LEDGER, "w"), indent=1)
            summary(f"Recorded ${usd:.2f} in render-lab/gpu/spend.json (all runs: ${ledger['total_usd']:.2f} of ${float(c.get('total_budget_usd', 25.0)):.2f}).")


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "estimate"
    if what == "run":
        sys.exit(run())
    if what == "cleanup":
        terminate_all("clean-up step"); sys.exit(0)
    c = cfg()
    print(json.dumps(estimate(c, frames_in_batch(c)), indent=1))
