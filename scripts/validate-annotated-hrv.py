"""Engineering-only replay against published resting ECG interval teaching data.

Source: PhysioNet Fantasia Database v1.0.0, teaching subset,
https://physionet.org/content/fantasia/1.0.0/subset/
Iyengar et al., Am J Physiol 1996;271:1078-1084.
Input: download the ten O1..O5/Y1..Y5 .txt series. No user health data,
no data redistribution, no physiological or physical-device validation claim.
"""
from pathlib import Path
import hashlib
import json
import math
import subprocess
import sys
import tempfile
import numpy as np

def metrics(ms):
    return float(np.sqrt(np.mean(np.diff(ms)**2))), float(60000 / np.mean(ms))

def main(root):
    fixtures, refs, checks, skipped = [], {}, {}, []
    for group in "OY":
        for n in range(1, 6):
            path = root / f"{group}{n}.txt"
            raw = np.loadtxt(path) * 1000.0
            checks[path.name] = hashlib.sha256(path.read_bytes()).hexdigest()
            elapsed = np.cumsum(raw)
            for minute in range(0, 100, 5):
                idx = int(np.searchsorted(elapsed, minute*60_000, side="left"))
                # Start at a beat boundary; interval timestamps are end of beats.
                a = raw[idx:]
                ends = np.cumsum(a)
                end_idx = int(np.searchsorted(ends, 180_000, side="right"))
                a, ends = a[:end_idx], ends[:end_idx]
                if len(a) < 2 or end_idx >= len(raw)-idx:
                    skipped.append([path.stem, minute, "short record"])
                    continue
                ticks = np.rint(a*1024.0/1000.0).astype(int)
                # Fixed one-second packet schedule, end-of-interval delivery.
                bins = np.ceil((ends - 1e-6)/1000).astype(int)
                packets = [ticks[bins==i].tolist() for i in range(1,181)]
                sel = (bins>60)&(bins<=180)
                qticks, raw_window = ticks[sel], a[sel]
                id = f"{path.stem}:{minute:02d}min"
                if not len(qticks)>1:
                    skipped.append([id,"no complete measurement window"]); continue
                fixtures.append({"id":id,"packets":packets})
                # Independent array-based reference on exactly the beats the
                # packet scheduling is meant to deliver during measurement.
                quant_ms = qticks*1000/1024.0
                rrmssd, hr = metrics(quant_ms)
                ormssd, ohr = metrics(raw_window)
                refs[id] = (qticks.tolist(), rrmssd, hr, float(np.sum(quant_ms)), ormssd, ohr)
    with tempfile.TemporaryDirectory() as td:
        p = Path(td)/"packets.json"; p.write_text(json.dumps(fixtures))
        got = json.loads(subprocess.check_output(["node",str(Path(__file__).with_name("replay-annotated-hrv.mjs")),str(p)]))
    passes, rejects, faults = [], [], []
    for row in got:
        ticks, rmssd, hr, observed, raw_rmssd, raw_hr = refs[row["id"]]
        if row["phase"]=="retake":
            rejects.append({"id":row["id"],"reason":row["reason"]}); continue
        f=row["file"]
        if not f:
            faults.append({"id":row["id"],"reason":"capture completed but exact audit file missing"}); continue
        dr=abs(f["reportedRmssdMs"]-rmssd); dh=abs(f["reportedRestingBpm"]-hr)
        if (f["rrTicks"]!=ticks or f["intervalCount"]!=len(ticks)
            or abs(f["observedMs"]-observed)>1e-6 or f["recordElapsedMs"]!=120000
            or dr>1e-8 or dh>1e-8):
            faults.append({"id":row["id"],"reason":"count, exact beat, time or math mismatch"}); continue
        passes.append({"id":row["id"],"beats":len(ticks),"rmssd_ms":rmssd,"hr_bpm":hr,
                       "calc_rmssd_error_ms":dr,"calc_hr_error_bpm":dh,
                       "quantization_rmssd_error_ms":abs(rmssd-raw_rmssd),"quantization_hr_error_bpm":abs(hr-raw_hr)})
    aggregate={"source":"PhysioNet Fantasia v1.0.0 subset; resting ECG-derived RR intervals, replayed through simulated one-second BLE packets",
               "sha256":checks,"attempted":len(got),"accepted":len(passes),"rejected":len(rejects),"faults":faults,"skipped":skipped,
               "beats_accepted":sum(p["beats"] for p in passes),
               "max_calculation_rmssd_error_ms":max((p["calc_rmssd_error_ms"] for p in passes),default=None),
               "max_calculation_hr_error_bpm":max((p["calc_hr_error_bpm"] for p in passes),default=None),
               "max_quantization_rmssd_error_ms":max((p["quantization_rmssd_error_ms"] for p in passes),default=None),
               "max_quantization_hr_error_bpm":max((p["quantization_hr_error_bpm"] for p in passes),default=None),
               "rmssd_range_ms":[min(p["rmssd_ms"] for p in passes),max(p["rmssd_ms"] for p in passes)] if passes else None,
               "reject_reasons":rejects,
               "limitation":"Only software arithmetic and accepted beats for replayed windows. Does not verify hardware, radio reception, signal correction, short-versus-long protocol agreement, or readiness decisions."}
    print(json.dumps(aggregate,indent=2))
    return 1 if faults or not passes else 0

if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1])))
