"""STUDIO RENDER LAB — demonstration clips from Google's video model (Gemini Omni Flash, gemini-omni-1.2-flash).

Run by .github/workflows/studio-omni.yml when render-lab/omni-batch.json is pushed. Needs the repository secret
GEMINI_API_KEY (a paid Gemini API key from Google AI Studio; the owner adds it himself, it is never written anywhere).

For each exercise in the batch: the prompt from render-lab/omni/prompts.json (one look for every clip, then the move's
own action, camera and working muscles), the character stills from the owner's reference video as subject references,
sent to the Interactions API. The clip is saved without its sound to render-lab/output/omni/<id>/<id>-<n>.mp4 with a
poster .jpg, the request (without the key) and what the API returned (without the video bytes).

Never spends more than the batch allows: clips x seconds x the price a second must fit max_usd, or nothing is sent.
"""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = os.environ.get("GEMINI_API_KEY", "")
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
MODEL_DEFAULT = "gemini-omni-1.2-flash"


def post(body, timeout=900):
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


def get(url, timeout=300):
    req = urllib.request.Request(url, headers={"x-goog-api-key": KEY})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def find_video(o):
    """the first {"type": "video", "data"|"uri": ...} anywhere in the response"""
    if isinstance(o, dict):
        if o.get("type") == "video" and (o.get("data") or o.get("uri")):
            return o
        if isinstance(o.get("output_video"), dict) and (o["output_video"].get("data") or o["output_video"].get("uri")):
            return o["output_video"]
        for v in o.values():
            f = find_video(v)
            if f:
                return f
    elif isinstance(o, list):
        for v in o:
            f = find_video(v)
            if f:
                return f
    return None


def strip(o):
    """the response without the video bytes, to keep as a record"""
    if isinstance(o, dict):
        return {k: (f"<{len(v)} base64 characters>" if k == "data" and isinstance(v, str) and len(v) > 200 else strip(v)) for k, v in o.items()}
    if isinstance(o, list):
        return [strip(v) for v in o]
    return o


def main():
    batch = json.load(open(os.path.join(LAB, "omni-batch.json")))
    P = json.load(open(os.path.join(LAB, "omni", "prompts.json")))
    ids, takes = batch["exercises"], int(batch.get("takes", 1))
    secs, res, aspect = int(batch.get("seconds", 8)), batch.get("resolution", "1080p"), batch.get("aspect_ratio", "16:9")
    price = float(batch.get("usd_a_second", 0.12))
    est = len(ids) * takes * secs * price
    print(f"{len(ids)} exercises x {takes} take(s) x {secs} s at ${price}/s = about ${est:.2f} (allowed ${batch['max_usd']})")
    if est > float(batch["max_usd"]):
        sys.exit("over the allowed spend: nothing sent")
    if not KEY:
        sys.exit("no GEMINI_API_KEY secret in the repository: nothing sent")
    refs = []
    for f in batch.get("references", ["omni/character-1.jpg", "omni/character-2.jpg"]):
        refs.append({"type": "image", "mime_type": "image/jpeg", "data": base64.b64encode(open(os.path.join(LAB, f), "rb").read()).decode()})
    out_root = os.path.join(LAB, "output", "omni")
    for eid in ids:
        m = P["moves"][eid]
        prompt = P["style"].replace("{muscles}", m["muscles"]).replace("{camera}", m["camera"]).replace("{action}", m["action"])
        prompt = f"{secs} second, {aspect} video. Use the images only as references for the athlete's look (his face, build, skin and shorts), not for his pose. " + prompt
        d = os.path.join(out_root, eid); os.makedirs(d, exist_ok=True)
        for t in range(takes):
            n = len([f for f in os.listdir(d) if f.endswith(".mp4")]) + 1
            base = os.path.join(d, f"{eid}-{n}")
            fmt = {"type": "video", "aspect_ratio": aspect, "resolution": res, "duration": f"{secs}s"}
            bodies = [
                {"model": batch.get("model", MODEL_DEFAULT), "input": refs + [{"type": "text", "text": prompt}], "response_format": [fmt]},
                {"model": batch.get("model", MODEL_DEFAULT), "input": refs + [{"type": "text", "text": prompt}],
                 "generation_config": {"video_config": {k: v for k, v in fmt.items() if k != "type"}}},
                {"model": batch.get("model", MODEL_DEFAULT), "input": refs + [{"type": "text", "text": prompt}]},
            ]
            t0 = time.time(); ok = False
            for k, body in enumerate(bodies):
                code, resp = post(body)
                rec = {"exercise": eid, "take": n, "request_shape": k, "http": code, "seconds_waited": round(time.time() - t0),
                       "prompt": prompt, "settings": fmt, "response": strip(resp)}
                json.dump(rec, open(base + f"-request{k}.json", "w"), indent=1)
                print(eid, n, "shape", k, "HTTP", code, f"{time.time() - t0:.0f}s", flush=True)
                if code == 200:
                    v = find_video(resp)
                    if not v:
                        print("  no video in the response", json.dumps(strip(resp))[:600]); break
                    raw = base64.b64decode(v["data"]) if v.get("data") else get(v["uri"])
                    open(base + "-sound.mp4", "wb").write(raw)
                    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", base + "-sound.mp4", "-an", "-c:v", "copy", base + ".mp4"], check=True)
                    os.remove(base + "-sound.mp4")
                    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "0.5", "-i", base + ".mp4", "-frames:v", "1", "-q:v", "3", base + ".jpg"], check=True)
                    ok = True; break
                if code != 400:
                    print("  ", json.dumps(strip(resp))[:800]); break
            if not ok:
                print(eid, n, "FAILED", flush=True)


if __name__ == "__main__":
    main()
