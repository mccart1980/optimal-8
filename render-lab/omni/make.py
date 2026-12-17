"""STUDIO RENDER LAB — demonstration clips from Google (Gemini Omni Flash for video, Nano Banana for stills).

Run by .github/workflows/studio-omni.yml when render-lab/omni-batch.json is pushed. Needs the repository secret
GEMINI_API_KEY (a paid key from Google AI Studio; the owner adds it himself, it is never written anywhere).

Two modes (omni-batch.json "mode"):
  stills  For each exercise, "takes" pictures of the athlete in the move's opening position (prompts.json "start"),
          drawn from the character stills (his look only). Saved to output/omni/stills/<id>-<n>.jpg. Each one is checked
          by eye; the one kept is copied to render-lab/omni/start/<id>.jpg.
  clips   For each exercise, "takes" clips that START from the kept still (render-lab/omni/start/<id>.jpg, sent as the
          first frame), follow the move's camera plan (prompts.json "views", one cut a segment) or, with "orbit": true,
          one slow full circle round him. Saved without sound to output/omni/<id>/<id>[-orbit]-<n>.mp4.

Every prompt names the coral muscles AND the muscles that must stay grey (the rest of prompts.json "groups").
Never spends more than the batch allows: the estimate must fit max_usd, or nothing is sent.
A request Google blocks as prohibited content is tried again as it was (up to 3 times in all): it is never sent again
without its size and length settings. A clip that comes back at the wrong size is marked WRONG SIZE in its record.
"""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = os.environ.get("GEMINI_API_KEY", "")
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
VIDEO_MODEL = "gemini-omni-1.2-flash"
IMAGE_MODELS = ["gemini-3.1-flash-image", "gemini-nano-banana-2.1"]
SIZES = {"720p": (1280, 720), "1080p": (1920, 1080), "4k": (3840, 2160)}


CAP_FILE = os.path.join(LAB, "omni", "cap.json")            # the most the owner allows in total; changed only when he says
LEDGER = os.path.join(LAB, "output", "omni", "spend.json")  # running total of everything sent, at the highest price


def call_cost(body):
    """the most one request can cost: video at $0.12 a second, a picture at $0.15"""
    fmt = body.get("response_format")
    fmt = fmt[0] if isinstance(fmt, list) else (fmt or {})
    if fmt.get("type") == "video":
        return 0.12 * float(str(fmt.get("duration", "15s")).rstrip("s"))
    return 0.15


def post(body, timeout=900):
    """every paid request goes through here: refused if it could take the running total past the owner's cap"""
    try:
        cap = float(json.load(open(CAP_FILE))["max_total_usd"])
    except Exception:
        sys.exit("no spending cap (render-lab/omni/cap.json): nothing sent")
    ledger = json.load(open(LEDGER)) if os.path.exists(LEDGER) else {"spent_usd": 0.0}
    cost = call_cost(body)
    if ledger["spent_usd"] + cost > cap + 1e-9:
        sys.exit(f"CAP: ${ledger['spent_usd']:.2f} spent of ${cap:.2f} allowed; this request (${cost:.2f}) would pass it: nothing sent")
    code, resp = _post(body, timeout)
    if code == 200:
        ledger["spent_usd"] = round(ledger["spent_usd"] + cost, 2)
        json.dump(ledger, open(LEDGER, "w"), indent=1)
        print(f"  running total ${ledger['spent_usd']:.2f} of ${cap:.2f}", flush=True)
    return code, resp


def _post(body, timeout=900):
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "x-goog-api-key": KEY})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        txt = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(txt)
        except Exception:
            return e.code, {"raw": txt[:4000]}
    except Exception as e:
        return 0, {"raw": repr(e)[:2000]}


def get(url, timeout=300):
    req = urllib.request.Request(url, headers={"x-goog-api-key": KEY})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def find(o, kind):
    """the first {"type": kind, "data"|"uri": ...} anywhere in the response"""
    if isinstance(o, dict):
        if o.get("type") == kind and (o.get("data") or o.get("uri")):
            return o
        for key in ("output_" + kind,):
            if isinstance(o.get(key), dict) and (o[key].get("data") or o[key].get("uri")):
                return o[key]
        for v in o.values():
            f = find(v, kind)
            if f:
                return f
    elif isinstance(o, list):
        for v in o:
            f = find(v, kind)
            if f:
                return f
    return None


def strip(o):
    """the response without the picture or video bytes, to keep as a record"""
    if isinstance(o, dict):
        return {k: (f"<{len(v)} characters>" if k in ("data", "signature") and isinstance(v, str) and len(v) > 200 else strip(v)) for k, v in o.items()}
    if isinstance(o, list):
        return [strip(v) for v in o]
    return o


def err_code(resp):
    e = resp.get("error") if isinstance(resp, dict) else None
    return (e or {}).get("code", "") if isinstance(e, dict) else ""


def b64(path):
    return base64.b64encode(open(path, "rb").read()).decode()


def film_frame(spec, out):
    """a still from one of our own checked films (spec: {"film": path under render-lab, "t": seconds}) or a picture ({"image": path})"""
    if "image" in spec:
        return os.path.join(LAB, spec["image"])
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(spec.get("t", 0)), "-i", os.path.join(LAB, spec["film"]),
                    "-frames:v", "1", "-vf", "scale=1024:-2", "-q:v", "3", out], check=True)
    return out


def film_piece(spec, out):
    """a few seconds of one of our own checked films, small and silent: the movement for Google to copy"""
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(spec.get("start", 0)), "-t", str(spec.get("seconds", 3)),
                    "-i", os.path.join(LAB, spec["film"]), "-an", "-vf", "scale=480:-2,fps=24", "-c:v", "libx264", "-crf", "28",
                    "-pix_fmt", "yuv420p", out], check=True)
    return out


POSE_NOTE = ("The FIRST image shows only the pose: copy exactly the position of his body, arms, legs, hands and feet, how deep he is, "
             "and where any equipment stands relative to him. Ignore everything else in the first image: its figure, its face, its "
             "colours, its lighting and its room. The other images show the athlete's look. ")
MOTION_NOTE = (" Movement reference <VIDEO_REF_0>: a plain grey figure in a gym doing this exact exercise, checked to be correct. Copy ONLY "
               "its movement: which hand and which foot move together, the rhythm and speed, how deep he goes and the positions he passes "
               "through. Never copy its look, its face, its colours, its shorts or its room.")


def colour(P, m):
    groups = P["groups"]
    red = [groups[g] for g in m["red"]]
    grey = [w for g, w in groups.items() if g not in m["red"]]
    join = lambda xs: ", ".join(xs[:-1]) + " and " + xs[-1] if len(xs) > 1 else xs[0]
    sides = f", {m['one_side']}" if m.get("one_side") else ", the same on the left and the right side"
    return P["colour"].replace("{red}", join(red)).replace("{sides}", sides).replace("{grey}", join(grey))


def save_record(path, rec):
    json.dump(rec, open(path, "w"), indent=1)


def stills(batch, P, ids, takes):
    est = len(ids) * takes * float(batch.get("usd_an_image", 0.15))
    print(f"{len(ids)} exercises x {takes} picture(s) at ${batch.get('usd_an_image', 0.15)} = about ${est:.2f} (allowed ${batch['max_usd']})")
    if est > float(batch["max_usd"]):
        sys.exit("over the allowed spend: nothing sent")
    if not KEY:
        sys.exit("no GEMINI_API_KEY secret in the repository: nothing sent")
    refs = [{"type": "image", "mime_type": "image/jpeg", "data": b64(os.path.join(LAB, f))}
            for f in batch.get("references", ["omni/character-1.jpg", "omni/character-2.jpg"])]
    d = os.path.join(LAB, "output", "omni", "stills"); os.makedirs(d, exist_ok=True)
    for eid in ids:
        m = P["moves"][eid]
        prompt = (P["still"].replace("{look}", P["look"]).replace("{colour}", colour(P, m))
                  .replace("{camera}", m["camera"]).replace("{start}", m["start"]))
        pose = batch.get("poses", {}).get(eid)
        lead, text = [], prompt
        if pose:
            lead = [{"type": "image", "mime_type": "image/jpeg", "data": b64(film_frame(pose, f"/tmp/pose-{eid}.jpg"))}]
            text = POSE_NOTE + prompt
        for t in range(takes):
            n = len([f for f in os.listdir(d) if f.startswith(eid + "-") and f.endswith(".jpg")]) + 1
            base = os.path.join(d, f"{eid}-{n}")
            fmt = {"type": "image", "mime_type": "image/jpeg", "aspect_ratio": batch.get("aspect_ratio", "16:9"), "image_size": batch.get("image_size", "2K")}
            done = False
            for model in IMAGE_MODELS:
                for attempt in range(3):
                    t0 = time.time()
                    code, resp = post({"model": model, "input": lead + refs + [{"type": "text", "text": text}], "response_format": fmt})
                    save_record(base + ".json", {"exercise": eid, "take": n, "model": model, "attempt": attempt + 1, "http": code,
                                                 "pose": pose, "prompt": text, "settings": fmt, "response": strip(resp)})
                    print(eid, n, model, "try", attempt + 1, "HTTP", code, err_code(resp), f"{time.time() - t0:.0f}s", flush=True)
                    if code == 200:
                        im = find(resp, "image")
                        if im:
                            open(base + ".jpg", "wb").write(base64.b64decode(im["data"]) if im.get("data") else get(im["uri"]))
                            done = True
                        else:
                            print("  no picture in the response", json.dumps(strip(resp))[:600])
                        break
                    if err_code(resp) == "prohibited_content" or code in (0, 429, 500, 503):
                        time.sleep(5); continue
                    break
                if done:
                    break
            if not done:
                print(eid, n, "FAILED", flush=True)


def edit(batch, takes):
    """change one detail of a start picture: batch "edits" = [{"exercise", "from" (a stills file name), "change"}]"""
    est = len(batch["edits"]) * takes * float(batch.get("usd_an_image", 0.15))
    print(f"{len(batch['edits'])} edit(s) x {takes} = about ${est:.2f} (allowed ${batch['max_usd']})")
    if est > float(batch["max_usd"]):
        sys.exit("over the allowed spend: nothing sent")
    if not KEY:
        sys.exit("no GEMINI_API_KEY secret in the repository: nothing sent")
    d = os.path.join(LAB, "output", "omni", "stills")
    for e in batch["edits"]:
        eid = e["exercise"]
        src = {"type": "image", "mime_type": "image/jpeg", "data": b64(os.path.join(d, e["from"]))}
        text = ("Edit this picture. Change ONLY this, and keep everything else exactly the same (the athlete, his face, his pose, "
                "the coral muscles, the lighting, the studio and the camera): " + e["change"])
        for t in range(takes):
            n = len([f for f in os.listdir(d) if f.startswith(eid + "-") and f.endswith(".jpg")]) + 1
            base = os.path.join(d, f"{eid}-{n}")
            fmt = {"type": "image", "mime_type": "image/jpeg", "aspect_ratio": batch.get("aspect_ratio", "16:9"), "image_size": batch.get("image_size", "2K")}
            done = False
            for model in IMAGE_MODELS:
                code, resp = post({"model": model, "input": [src, {"type": "text", "text": text}], "response_format": fmt})
                save_record(base + ".json", {"exercise": eid, "take": n, "model": model, "edit_of": e["from"], "http": code,
                                             "prompt": text, "settings": fmt, "response": strip(resp)})
                print(eid, n, "edit of", e["from"], model, "HTTP", code, err_code(resp), flush=True)
                if code == 200:
                    im = find(resp, "image")
                    if im:
                        open(base + ".jpg", "wb").write(base64.b64decode(im["data"]) if im.get("data") else get(im["uri"]))
                        done = True
                    break
            if not done:
                print(eid, n, "FAILED", flush=True)


def clips(batch, P, ids, takes):
    secs, res, aspect = int(batch.get("seconds", 15)), batch.get("resolution", "1080p"), batch.get("aspect_ratio", "16:9")
    jobs = [(e, bool(batch.get("orbit", False))) for e in ids] + [(e, True) for e in batch.get("orbit_too", [])]
    price = float(batch.get("usd_a_second", 0.12))
    est = sum(takes * (min(int(P["moves"][e].get("seconds", 6)), 10) if P["moves"][e].get("last_frame") else secs) * price for e, _ in jobs)
    print(f"{len(jobs)} clip(s) x {takes} take(s) x {secs} s at ${price}/s = about ${est:.2f} (allowed ${batch['max_usd']})")
    if est > float(batch["max_usd"]):
        sys.exit("over the allowed spend: nothing sent")
    if not KEY:
        sys.exit("no GEMINI_API_KEY secret in the repository: nothing sent")
    for eid in ids:
        if not os.path.exists(os.path.join(LAB, "omni", "start", eid + ".jpg")):
            sys.exit(f"{eid}: no checked start picture (render-lab/omni/start/{eid}.jpg): nothing sent")
    out_root = os.path.join(LAB, "output", "omni")
    for eid, orbit in jobs:
        m = P["moves"][eid]
        views = P["orbit"] if orbit else " ".join(m["views"])
        prompt = (P["clip"].replace("{look}", P["look"]).replace("{colour}", colour(P, m)).replace("{motion}", P["motion"])
                  .replace("{views}", views).replace("{action}", m["action"]))
        prompt = f"<FIRST_FRAME> {secs} second, {aspect} video. " + prompt
        first = {"type": "image", "mime_type": "image/jpeg", "data": b64(os.path.join(LAB, "omni", "start", eid + ".jpg"))}
        d = os.path.join(out_root, eid); os.makedirs(d, exist_ok=True)
        tag = f"{eid}-orbit" if orbit else eid
        for t in range(takes):
            n = len([f for f in os.listdir(d) if f.startswith(tag + "-") and f[len(tag) + 1:-4].isdigit() and f.endswith(".mp4")]) + 1
            base = os.path.join(d, f"{tag}-{n}")
            fmt = {"type": "video", "aspect_ratio": aspect, "resolution": res, "duration": f"{secs}s"}
            if m.get("last_frame"):
                # between two checked pictures: Google allows at most 10 seconds for this
                secs_i = min(int(m.get("seconds", 6)), 10)
                fmt_i = {"type": "video", "aspect_ratio": aspect, "resolution": res, "duration": f"{secs_i}s"}
                last = {"type": "image", "mime_type": "image/jpeg", "data": b64(os.path.join(LAB, m["last_frame"]))}
                text_i = (f"<FIRST_FRAME> {secs_i} second, {aspect} video, one continuous shot. It starts exactly on the first image and ends exactly on the second image. " +
                          P["clip"].replace("{look}", P["look"]).replace("{colour}", colour(P, m)).replace("{motion}", P["motion"])
                          .replace("{views}", m["camera"] + ".").replace("{action}", m["action"]))
                body = {"model": batch.get("model", VIDEO_MODEL), "input": [first, last, {"type": "text", "text": text_i}], "response_format": [fmt_i]}
                fmt, secs_use = fmt_i, secs_i
            mref = m.get("motion_ref") if batch.get("use_motion_ref", True) and not orbit else None
            extra = [] if m.get("last_frame") else [{"type": "image", "mime_type": "image/jpeg", "data": b64(os.path.join(LAB, r["image"]))} for r in m.get("position_refs", [])]
            note = "".join(" " + r["text"] for r in m.get("position_refs", []))
            if m.get("last_frame"):
                pass
            elif extra and not mref:
                body = {"model": batch.get("model", VIDEO_MODEL), "input": [first] + extra + [{"type": "text", "text": prompt + note}], "response_format": [fmt]}
            elif mref:
                vid = {"type": "video", "mime_type": "video/mp4", "data": b64(film_piece(mref, f"/tmp/motion-{eid}.mp4"))}
                body = {"model": batch.get("model", VIDEO_MODEL), "input": [first, vid, {"type": "text", "text": prompt + MOTION_NOTE}], "response_format": [fmt]}
            else:
                body = {"model": batch.get("model", VIDEO_MODEL), "input": [first, {"type": "text", "text": prompt}], "response_format": [fmt]}
            ok = False
            for attempt in range(3):
                t0 = time.time()
                code, resp = post(body)
                rec = {"exercise": eid, "take": n, "orbit": orbit, "attempt": attempt + 1, "http": code, "seconds_waited": round(time.time() - t0),
                       "motion_ref": mref if len(body["input"]) == 3 and mref else None, "position_refs": [r["image"] for r in m.get("position_refs", [])] if extra and len(body["input"]) > 2 else None, "prompt": body["input"][-1]["text"], "settings": fmt, "response": strip(resp)}
                save_record(base + ".json", rec)
                print(tag, n, "try", attempt + 1, "HTTP", code, err_code(resp), f"{time.time() - t0:.0f}s", flush=True)
                if code == 200:
                    v = find(resp, "video")
                    if not v:
                        print("  no video in the response", json.dumps(strip(resp))[:600]); break
                    raw = base64.b64decode(v["data"]) if v.get("data") else get(v["uri"])
                    open(base + "-sound.mp4", "wb").write(raw)
                    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", base + "-sound.mp4", "-an", "-c:v", "copy", base + ".mp4"], check=True)
                    os.remove(base + "-sound.mp4")
                    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "0.5", "-i", base + ".mp4", "-frames:v", "1", "-q:v", "3", base + ".jpg"], check=True)
                    probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                                            "-show_entries", "format=duration", "-of", "json", base + ".mp4"], capture_output=True, text=True).stdout
                    pj = json.loads(probe); s = pj["streams"][0]; dur = float(pj["format"]["duration"])
                    want = SIZES.get(res)
                    rec["got"] = {"width": s["width"], "height": s["height"], "seconds": round(dur, 2)}
                    if want and (s["width"], s["height"]) != want and (s["height"], s["width"]) != want:
                        rec["got"]["fault"] = "WRONG SIZE"; print("  WRONG SIZE", s["width"], s["height"])
                    if abs(dur - (secs_use if m.get("last_frame") else secs)) > 1.0:
                        rec["got"]["fault"] = (rec["got"].get("fault", "") + " WRONG LENGTH").strip(); print("  WRONG LENGTH", dur)
                    save_record(base + ".json", rec)
                    ok = True; break
                if err_code(resp) == "prohibited_content" or code in (0, 429, 500, 503):
                    time.sleep(5); continue
                if code == 400 and len(body["input"]) >= 3 and not m.get("last_frame"):
                    print("  the extra reference was refused; sending again without it:", json.dumps(strip(resp))[:300])
                    body = {**body, "input": [first, {"type": "text", "text": prompt}]}; continue
                print("  ", json.dumps(strip(resp))[:800]); break
            if not ok:
                print(tag, n, "FAILED", flush=True)


def run(batch, P):
    ids, takes = batch.get("exercises", []), int(batch.get("takes", 1))
    if batch.get("mode", "clips") == "stills":
        stills(batch, P, ids, takes)
    elif batch["mode"] == "edit":
        edit(batch, takes)
    else:
        clips(batch, P, ids, takes)


def main():
    batch = json.load(open(os.path.join(LAB, "omni-batch.json")))
    P = json.load(open(os.path.join(LAB, "omni", "prompts.json")))
    # "jobs": several stills, edits or clips runs one after the other, each with its own settings and its own max_usd
    for job in batch.get("jobs", [batch]):
        merged = {k: v for k, v in batch.items() if k != "jobs"}
        merged.update(job)
        print("==", merged.get("mode", "clips"), merged.get("exercises") or [e["exercise"] for e in merged.get("edits", [])], flush=True)
        try:
            run(merged, P)
        except SystemExit as e:
            print("  stopped:", e, flush=True)


if __name__ == "__main__":
    main()
