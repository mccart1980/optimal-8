"""Frozen cycle comparator: same pinned real Apple Watch pressing recordings,
paired correct intended press route and deliberate wrong squat route. Counts only;
not independent lift identity, timing, free-weight flat bench or velocity validation.
"""
import argparse, collections, csv, hashlib, io, json, math, pathlib, re, zipfile
SOURCE_SHA = "acf2fbf6d10f6dc7cfff7441116e90fb01d3294b81b9359f5ea3372f881341e8"
PRESS = {"30BP": "incline-barbell", "30DBP": "incline-dumbbell", "45DBP": "incline-dumbbell", "MIBP": "machine-incline"}
def convert(archive, motion, labels):
    with open(archive,"rb") as f:
        assert hashlib.file_digest(f,"sha256").hexdigest() == SOURCE_SHA, "dataset bytes changed"
    cases, truth, excluded = [], [], []
    with zipfile.ZipFile(archive) as z:
        for name in sorted(z.namelist()):
            base=pathlib.PurePosixPath(name).name
            fields=base.split("_")
            if len(fields)<3 or fields[1] not in PRESS or not base.endswith(".csv"): continue
            case=f"press-{len(cases)+len(excluded)+1:02d}"
            with z.open(name) as stream: rows=list(csv.DictReader(io.TextIOWrapper(stream,encoding="utf-8")))
            expected={row["reps"] for row in rows}
            label_match=re.search(r"_R(\d+)-",base)
            # Exactly one malformed record has no rep count label. Keep it in attrition.
            if not label_match or expected != {f"{int(label_match[1])}.0"}:
                excluded.append({"case":case,"reason":"missing-consistent-count-label"})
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
            cases.append({"caseId":case+"-bench","lift":"bench","samples":samples})
            cases.append({"caseId":case+"-squat","lift":"squat","samples":samples})
            truth.append({"caseId":case+"-bench","expected":int(label_match[1]),"kind":"target/"+PRESS[fields[1]],"route":"bench"})
            truth.append({"caseId":case+"-squat","expected":0,"kind":"off-target/"+PRESS[fields[1]],"route":"squat"})
    assert len(cases)==48 and len(excluded)==1 and sum(x["expected"] for x in truth)==269
    pathlib.Path(motion).write_text("".join(json.dumps(x,separators=(",",":"),allow_nan=False)+"\n" for x in cases))
    pathlib.Path(labels).write_text(json.dumps({"labels":truth,"excluded":excluded},indent=2))
    assert pathlib.Path(motion).stat().st_size<=100_000_000
    print(f"Public dataset: 24 labelled press sets, 48 route cases, 269 expected target reps; {len(excluded)} unlabelled excluded.")
def score(labels,predictions):
    manifest=json.loads(pathlib.Path(labels).read_text())
    labels=manifest["labels"]; found=[json.loads(l) for l in pathlib.Path(predictions).read_text().splitlines()]
    preds={x["caseId"]:x for x in found}
    assert len(preds)==len(found)==len(labels) and set(preds)=={x["caseId"] for x in labels}
    groups={"target":[l for l in labels if l["route"]=="bench"],"off-target":[l for l in labels if l["route"]=="squat"]}
    for kind in sorted({l["kind"] for l in labels}): groups[kind]=[l for l in labels if l["kind"]==kind]
    result={}
    for key,subset in groups.items():
        if not subset: continue
        result[key]={}
        for mode in ("legacy","experimental","continuousReplay","phaseReplay","cycleReplay"):
            def count(l):return len(preds[l["caseId"]][mode])
            errors=[abs(count(l)-l["expected"]) for l in subset]
            result[key][mode]={"sets":len(subset),"expected_reps":sum(l["expected"] for l in subset),
               "predicted_reps":sum(count(l) for l in subset),"nonzero_sets":sum(count(l)>0 for l in subset),"exact_sets":sum(e==0 for e in errors),
               "within_one":sum(e<=1 for e in errors),"mae_count":round(sum(errors)/len(errors),3),
               "anchor_loss_sets":sum(preds[l["caseId"]]["anchorLosses"]>0 for l in subset),
               "transport_gap_sets":sum(preds[l["caseId"]]["timestampGaps"]>0 for l in subset),
               "experimental_withheld_sets":sum(preds[l["caseId"]]["experimentalWithheld"] for l in subset),
               "continuous_withheld_sets":sum(preds[l["caseId"]]["continuousReplayWithheld"] for l in subset),
               "phase_withheld_sets":sum(preds[l["caseId"]]["phaseReplayWithheld"] for l in subset),
               "cycle_withheld_sets":sum(preds[l["caseId"]]["cycleReplayWithheld"] for l in subset)}
    audit={}
    for key,subset in groups.items():
        counts=collections.Counter()
        for l in subset:counts.update(preds[l["caseId"]]["cycleAudit"])
        audit[key]=dict(counts)
    # Frozen real comparator already replayed these exact records and routes.
    # Audit instrumentation must not silently alter its outputs.
    assert result["target"]["cycleReplay"]["predicted_reps"]==98 and result["off-target"]["cycleReplay"]["predicted_reps"]==98
    assert result["target"]["continuousReplay"]["predicted_reps"]==242 and result["target"]["phaseReplay"]["predicted_reps"]==200
    print(json.dumps({"results":result,"cycleAudit":audit,"source_excluded":manifest["excluded"],
     "note":"Count only, not first-two or speed accuracy. Paired squat route deliberately wrong; not app exercise recognition. Archive used earlier; not independent held-out."},indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();sp=p.add_subparsers(dest="cmd",required=True)
    x=sp.add_parser("convert");x.add_argument("archive");x.add_argument("motion");x.add_argument("labels")
    x=sp.add_parser("score");x.add_argument("labels");x.add_argument("predictions")
    a=p.parse_args()
    if a.cmd=="convert":convert(a.archive,a.motion,a.labels)
    else:score(a.labels,a.predictions)
