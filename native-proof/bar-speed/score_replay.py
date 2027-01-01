#!/usr/bin/env python3
"""Score predictions against separately held labels; no expected count in the detector.
Do not run on private records in CI. Only independent timestamp labels are supported.
"""
import argparse
import json
import math
from functools import lru_cache

def match_ordered(truth, found, tolerance):
    """Maximise one-to-one matches, then minimise total absolute time error."""
    @lru_cache(None)
    def solve(i, j):
        if i == len(truth) or j == len(found):
            return (0, 0.0, ())
        options = [solve(i+1, j), solve(i, j+1)]
        err = abs(truth[i]-found[j])
        if err <= tolerance:
            n, cost, pairs = solve(i+1, j+1)
            options.append((n+1, cost+err, ((i,j),)+pairs))
        return min(options, key=lambda result: (-result[0], result[1], result[2]))
    return solve(0,0)[2]

def checked_times(xs):
    if not isinstance(xs,list) or len(xs)>100 or any(not isinstance(x,(int,float)) or isinstance(x,bool) or not math.isfinite(x) or x<0 for x in xs):
        raise ValueError("Invalid times")
    if any(a>=b for a,b in zip(xs,xs[1:])):
        raise ValueError("Non-increasing times")
    return xs

def score_case(label, prediction, tolerance, channel):
    truth = checked_times(label["repEndS"])
    result = {"caseId":label["caseId"],"attempted":1,"labelledReps":len(truth),"countExact":False,"firstTwoEligible":len(truth)>=2,"firstTwoCorrect":False,"withheld":False,"timingScorable":False,"matches":0,"missed":len(truth),"false":0,"predictedReps":0,"unscoredPredictedReps":0}
    if prediction is None:
        result["withheld"]=True
        return result
    if prediction["lift"]!=label["lift"]:
        raise ValueError("Lift mismatch")
    raw = prediction[channel]
    times = checked_times([r["filtered"]["endS"] if channel in ("experimental","continuousReplay","phaseReplay","cycleReplay") else r["endS"] for r in raw])
    result["predictedReps"]=len(times)
    # Keep failed capture and unalignable timestamps in the denominator.
    # Legacy and experimental use anchor-loss gating. Continuous replay uses
    # source completeness, not the legacy detector anchor.
    withheld_key = {"continuousReplay":"continuousReplayWithheld", "phaseReplay":"phaseReplayWithheld","cycleReplay":"cycleReplayWithheld"}.get(channel,"experimentalWithheld")
    if prediction.get(withheld_key,True) or not prediction.get("timingScorable",False):
        result["withheld"]=True
        result["unscoredPredictedReps"]=len(times)
        return result
    pairs=match_ordered(truth,times,tolerance)
    result.update(timingScorable=True,countExact=len(truth)==len(times),matches=len(pairs),missed=len(truth)-len(pairs),false=len(times)-len(pairs),
                  firstTwoCorrect=len(truth)>=2 and (0,0) in pairs and (1,1) in pairs)
    return result

def read_jsonl(path):
    records={}
    with open(path,encoding="utf-8") as f:
        for line in f:
            if not line.strip(): continue
            record=json.loads(line)
            case=record["caseId"]
            if not isinstance(case,str) or not case or case in records:raise ValueError("Invalid or duplicate case ID")
            records[case]=record
    if not records:raise ValueError("Empty input")
    return records

def self_test():
    label={"caseId":"known","lift":"bench","repEndS":[1.0,2.0,3.0]}
    def pred(times,**overrides):
        return dict({"caseId":"known","lift":"bench","experimental":[{"filtered":{"endS":t}} for t in times],"timingScorable":True,"experimentalWithheld":False},**overrides)
    good=score_case(label,pred([1.01,1.99,3]),.15,"experimental")
    assert good["firstTwoCorrect"] and good["matches"]==3
    ghost=score_case(label,pred([.2,2,3]),.15,"experimental")
    assert ghost["countExact"] and ghost["matches"]==2 and ghost["missed"]==1 and ghost["false"]==1 and not ghost["firstTwoCorrect"]
    gap=score_case(label,pred([1,2,3],timingScorable=False),.15,"experimental")
    assert gap["attempted"]==1 and gap["withheld"] and not gap["firstTwoCorrect"] and gap["unscoredPredictedReps"]==3
    assert score_case(label,None,.15,"experimental")["withheld"]
    controls={"caseId":"negative","lift":"bench","repEndS":[]}
    assert score_case(controls, pred([1,2]),.15,"experimental")["false"]==2
    continuous = pred([1,2,3], experimentalWithheld=True, continuousReplayWithheld=False, continuousReplay=[{"filtered":{"endS":t}} for t in [1,2,3]])
    assert score_case(label, continuous,.15,"continuousReplay")["firstTwoCorrect"]
    assert score_case(label, continuous,.15,"experimental")["withheld"]
    continuous["continuousReplayWithheld"]=True
    assert score_case(label, continuous,.15,"continuousReplay")["withheld"]
    print("Independent scorer: identity, equal-count ghost, gap, anchor-only loss and negative controls passed.")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--self-test",action="store_true")
    p.add_argument("--labels")
    p.add_argument("--predictions")
    p.add_argument("--tolerance-s",type=float)
    p.add_argument("--channel",choices=["legacy","experimental","continuousReplay","phaseReplay","cycleReplay"],default="experimental")
    args=p.parse_args()
    if args.self_test: self_test(); return
    if not args.labels or not args.predictions or args.tolerance_s is None or not math.isfinite(args.tolerance_s) or not 0<args.tolerance_s<=1:
        p.error("Supply labels, predictions, and a prespecified timing tolerance in seconds")
    labels,predictions=read_jsonl(args.labels),read_jsonl(args.predictions)
    if set(predictions)-set(labels):raise ValueError("Unexpected predictions")
    rows=[score_case(label,predictions.get(i),args.tolerance_s,args.channel) for i,label in labels.items()]
    totals={k:sum(row[k] for row in rows) for k in rows[0] if k!="caseId"}
    totals["falseControlSets"]=sum(row["labelledReps"]==0 and row["false"]>0 for row in rows)
    totals["negativeAttempts"]=sum(row["labelledReps"]==0 for row in rows)
    denominator=totals["matches"]+totals["false"]
    totals["precisionScorable"]=totals["matches"]/denominator if denominator else None
    totals["recallAllAttempts"]=totals["matches"]/totals["labelledReps"] if totals["labelledReps"] else None
    totals["firstTwoCoverage"]=totals["firstTwoCorrect"]/totals["firstTwoEligible"] if totals["firstTwoEligible"] else None
    totals["toleranceS"]=args.tolerance_s
    print(json.dumps({"totals":totals,"cases":rows},indent=2))
if __name__=="__main__":main()
