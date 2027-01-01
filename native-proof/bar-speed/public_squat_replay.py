"""Frozen count-only challenge on the pinned MIT Gym Workout IMU v1 archive.
Smith squat is a guided proxy; slow half Smith is a range/tempo stress.
Pressing and single-leg half squats deliberately use the wrong squat route.
Never pass label counts to the detector; no free-weight, first-two, timing,
velocity or general exercise-recognition validity is established here.
"""
import argparse, collections, csv, hashlib, io, json, math, pathlib, re, zipfile
SOURCE_SHA = "acf2fbf6d10f6dc7cfff7441116e90fb01d3294b81b9359f5ea3372f881341e8"
GROUP = {"SMS": "guided-smith", "SHSS": "slow-half-smith", "SSLHS": "off-target-single-leg", "30BP": "off-target-press", "30DBP": "off-target-press", "45DBP": "off-target-press", "MIBP": "off-target-press"}
TARGET = {"guided-smith", "slow-half-smith"}
def convert(archive, motion, labels):
    with open(archive,"rb") as f:
        assert hashlib.file_digest(f,"sha256").hexdigest() == SOURCE_SHA, "dataset bytes changed"
    cases, truth, excluded = [], [], []
    inventory=collections.Counter()
    with zipfile.ZipFile(archive) as z:
        for name in sorted(z.namelist()):
            base=pathlib.PurePosixPath(name).name
            fields=base.split("_")
            if len(fields)<3 or not base.endswith(".csv"): continue
            inventory[fields[1]] += 1
            if fields[1] not in GROUP: continue
            group=GROUP[fields[1]]
            case=f"challenge-{len(cases)+len(excluded)+1:03d}"
            with z.open(name) as stream: rows=list(csv.DictReader(io.TextIOWrapper(stream,encoding="utf-8")))
            expected={row["reps"] for row in rows}
            label_match=re.search(r"_R(\d+)-",base)
            # Keep any missing or inconsistent source label in attrition.
            if not label_match or expected != {f"{int(label_match[1])}.0"}:
                excluded.append({"group":group,"reason":"missing-consistent-count-label"})
                continue
            samples=[]
            def xyz(row, field):
                return [float(row[f"wristMotion_{field}{axis}"]) for axis in "XYZ"]
            for row in rows:
                if not row["wristMotion_gravityX"]: continue
                g=xyz(row,"gravity"); a=xyz(row,"acceleration"); w=xyz(row,"rotationRate")
                norm=math.sqrt(sum(v*v for v in g))
                # Sensor Logger wrist acceleration is gravity-removed in g;
                # mirror the product gravity projection. Avoid extrapolating gaps.
                if not 0.9<=norm<=1.1: raise ValueError("invalid source gravity")
                t=float(row["secondsElapsed"])
                up=-sum(x*y for x,y in zip(a,g))/norm*9.80665
                samples.append([t,up,math.sqrt(sum(x*x for x in w)),*g])
            if not samples or len(samples)>60000 or samples[-1][0]-samples[0][0]>600:
                raise ValueError("record exceeds replay bounds")
            cases.append({"caseId":case,"lift":"squat","samples":samples})
            truth.append({"caseId":case,"expected":int(label_match[1]) if group in TARGET else 0,"source_reps":int(label_match[1]),"kind":group})
    assert sum(x["source_reps"] for x in truth if x["kind"]=="off-target-press")==269
    assert len([x for x in truth if x["kind"]=="off-target-press"])==24
    assert cases, "no challenge data"
    pathlib.Path(motion).write_text("".join(json.dumps(x,separators=(",",":"),allow_nan=False)+"\n" for x in cases))
    assert pathlib.Path(motion).stat().st_size <= 100_000_000, "replay file exceeds bounded input"
    pathlib.Path(labels).write_text(json.dumps({"labels":truth,"excluded":excluded,"inventory":dict(inventory)},indent=2))
    print(f"Pinned corpus inventory: {dict(inventory)}; challenge includes {len(cases)} sets, {len(excluded)} excluded.")
def score(labels,predictions):
    manifest=json.loads(pathlib.Path(labels).read_text())
    labels=manifest["labels"]; found=[json.loads(l) for l in pathlib.Path(predictions).read_text().splitlines()]
    preds={x["caseId"]:x for x in found}
    assert len(preds)==len(found)==len(labels) and set(preds)=={x["caseId"] for x in labels}
    groups={kind:[l for l in labels if l["kind"]==kind] for kind in sorted(set(GROUP.values()))}
    result={}
    for key,subset in groups.items():
        if not subset:
            result[key]={"sets":0,"note":"no verified source cases"}
            continue
        result[key]={}
        for mode in ("legacy","experimental","continuousReplay","phaseReplay"):
            def count(l):return len(preds[l["caseId"]][mode])
            errors=[abs(count(l)-l["expected"]) for l in subset]
            result[key][mode]={"sets":len(subset),"expected_reps":sum(l["expected"] for l in subset),
               "source_reps":sum(l["source_reps"] for l in subset),"predicted_reps":sum(count(l) for l in subset),"nonzero_sets":sum(count(l)>0 for l in subset),"exact_sets":sum(e==0 for e in errors),
               "within_one":sum(e<=1 for e in errors),"mae_count":round(sum(errors)/len(errors),3),
               "anchor_loss_sets":sum(preds[l["caseId"]]["anchorLosses"]>0 for l in subset),
               "transport_gap_sets":sum(preds[l["caseId"]]["timestampGaps"]>0 for l in subset),
               "experimental_withheld_sets":sum(preds[l["caseId"]]["experimentalWithheld"] for l in subset),
               "continuous_withheld_sets":sum(preds[l["caseId"]]["continuousReplayWithheld"] for l in subset),
               "phase_withheld_sets":sum(preds[l["caseId"]]["phaseReplayWithheld"] for l in subset)}
    print(json.dumps({"results":result,"source_inventory":manifest["inventory"],"source_excluded":manifest["excluded"],
     "note":"Counts only; guided and short-range separate; off-target expected 0 selected squat reps, not zero actual movements. Corpus previously explored; no independent timing or velocity. Phase was frozen on synthetic development."},indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();sp=p.add_subparsers(dest="cmd",required=True)
    x=sp.add_parser("convert");x.add_argument("archive");x.add_argument("motion");x.add_argument("labels")
    x=sp.add_parser("score");x.add_argument("labels");x.add_argument("predictions")
    a=p.parse_args()
    if a.cmd=="convert":convert(a.archive,a.motion,a.labels)
    else:score(a.labels,a.predictions)
