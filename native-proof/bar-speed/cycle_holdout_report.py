#!/usr/bin/env python3
"""Group the independent synthetic score by scenario and lift; no hidden exclusions."""
import json
import statistics
import sys
from pathlib import Path
from score_replay import read_jsonl, score_case, match_ordered

root=Path(sys.argv[1])
labels=read_jsonl(root/"labels.jsonl")
predictions=read_jsonl(root/"predictions.jsonl")
assert set(labels)==set(predictions)
assert all(record["synthetic"] for record in labels.values())
assert len(labels)==108
# A declared source gap cannot yield a continuous candidate; do not score incomplete
# or non-timestamp-aligned capture as successful.
for case,label in labels.items():
    if label["expectedWithhold"]:
        assert predictions[case]["continuousReplayWithheld"] and not predictions[case]["continuousReplay"],case
        assert predictions[case]["phaseReplayWithheld"] and not predictions[case]["phaseReplay"],case
        assert predictions[case]["cycleReplayWithheld"] and not predictions[case]["cycleReplay"],case
out={"notice":"Synthetic ideal wrist displacement, not physical or clinical bar-speed validation.",
     "primaryToleranceS":0.25,"sensitivityToleranceS":0.5,"results":{}}
for tolerance in (0.25,0.5):
    runs={}
    for channel in ("legacy","experimental","continuousReplay","phaseReplay","cycleReplay"):
        annotated=[(label,score_case(label,predictions[case],tolerance,channel),predictions[case]) for case,label in labels.items()]
        def summarize(records):
            rows=[r for _,r,_ in records]
            totals={k:sum(r[k] for r in rows) for k in rows[0] if k!="caseId"}
            totals["falseControlSets"]=sum(r["labelledReps"]==0 and r["false"]>0 for r in rows)
            totals["negativeAttempts"]=sum(r["labelledReps"]==0 for r in rows)
            totals["firstTwoCoverage"]=totals["firstTwoCorrect"]/totals["firstTwoEligible"] if totals["firstTwoEligible"] else None
            totals["recallAllAttempts"]=totals["matches"]/totals["labelledReps"] if totals["labelledReps"] else None
            errors=[]
            for label,r,pred in records:
                if not r["timingScorable"]: continue
                reps=[x if channel=="legacy" else x["filtered"] for x in pred[channel]]
                pairs=match_ordered(label["repEndS"],[x["endS"] for x in reps],tolerance)
                errors += [reps[j]["meanMps"]-label["trueMeanMps"][i] for i,j in pairs]
            totals["matchedSyntheticMeanSpeedError"]={"n":len(errors),"biasMps":statistics.mean(errors),"maeMps":statistics.mean(map(abs,errors))} if errors else None
            return totals
        runs[channel]={"overall":summarize(annotated),
                       "byScenario":{name:summarize([x for x in annotated if x[0]["scenario"]==name]) for name in sorted({x[0]["scenario"] for x in annotated})},
                       "byLift":{name:summarize([x for x in annotated if x[0]["lift"]==name]) for name in sorted({x[0]["lift"] for x in annotated})}}
    out["results"][str(tolerance)]=runs
(root/"summary.json").write_text(json.dumps(out,indent=2)+"\n")
print(json.dumps(out,indent=2))
