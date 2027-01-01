#!/usr/bin/env python3
"""Frozen selective diagnostic audit. No app integration or medical/velocity claim.
Both consensus rules fixed before fresh synthetic data or comparator predictions.
Public pressing is a pinned count-only corpus used previously, not held-out."""
import argparse,collections,json,math
from pathlib import Path
from score_replay import read_jsonl,match_ordered
TIME_TOL=.25
ABS_SPEED_TOL=.10
REL_SPEED_TOL=.25
CHANNELS=("legacy","continuousReplay","phaseReplay","cycleReplay")
def candidates(p,channel):
    if p is None or not p.get("timingScorable",False):return None
    flag={"legacy":"experimentalWithheld","continuousReplay":"continuousReplayWithheld","phaseReplay":"phaseReplayWithheld","cycleReplay":"cycleReplayWithheld"}[channel]
    if p.get(flag,True) or p.get("maxInputIntervalS",1)>.04+1e-9:return None
    items=p.get(channel,[])
    reps=[r if channel=="legacy" else r.get("filtered") for r in items]
    if len(reps)<2:return None
    prev=0
    for r in reps:
        if not isinstance(r,dict) or not all(isinstance(r.get(k),(int,float)) and math.isfinite(r[k]) for k in ("endS","meanMps","peakMps","travelM")):return None
        if not prev<r["endS"]<=(p.get("resampledSamples",0)/100+2) or not 0<r["meanMps"]<=r["peakMps"]<8 or not 0<r["travelM"]<2:return None
        prev=r["endS"]
    return reps
def consensus(p):
    a,b=candidates(p,"phaseReplay"),candidates(p,"cycleReplay")
    if a is None or b is None:return None,"source-or-insufficient-candidates"
    if len(a)!=len(b):return None,"count-disagreement"
    for x,y in zip(a,b):
        if abs(x["endS"]-y["endS"])>TIME_TOL:return None,"timing-disagreement"
        if abs(x["meanMps"]-y["meanMps"])>max(ABS_SPEED_TOL,REL_SPEED_TOL*max(x["meanMps"],y["meanMps"])):return None,"speed-disagreement"
    return b,"agreement" # never claim numerical validity; just score the existing frozen cycle comparator
def decisions(predictions,groups):
    assert set(predictions)==set(groups)
    results={k:{case:candidates(p,k) for case,p in predictions.items()} for k in CHANNELS}
    reason=collections.Counter()
    results["consensus"]={}
    for case,p in predictions.items():
        c,r=consensus(p);results["consensus"][case]=c;reason[r]+=1
    passing=collections.Counter(groups[case] for case,r in results["consensus"].items() if r is not None)
    results["exclusiveConsensus"]={case:r if r is not None and passing[groups[case]]==1 else None for case,r in results["consensus"].items()}
    reason["cross-route-ambiguous"]=sum(r is not None and passing[groups[c]]>1 for c,r in results["consensus"].items())
    return results,dict(reason)
def ident_metrics(labels,rows):
    out=collections.Counter(attempted=len(labels))
    for case,t in labels.items():
        truth=t["repEndS"];pred=rows[case];eligible=len(truth)>=2
        out["eligibleFirstTwo"]+=eligible;out["negativeAttempts"]+=not truth;out["knownGapAttempts"]+=t.get("expectedWithhold",False)
        if pred is None:out["abstained"]+=1;continue
        out["accepted"]+=1;out["acceptedOnGap"]+=t.get("expectedWithhold",False)
        times=[r["endS"] for r in pred];pairs=match_ordered(truth,times,TIME_TOL)
        if not truth:out["falseAcceptNegative"]+=1
        if eligible:out["acceptedEligible"]+=1
        exact=len(times)==len(truth)
        identity=eligible and exact and (0,0) in pairs and (1,1) in pairs
        out["acceptedExactCount"]+=exact
        out["acceptedCorrectFirstTwo"]+=identity
        out["acceptedWrongFirstTwo"]+=eligible and not identity
        out["acceptedAllRepsMatched"]+=eligible and exact and len(pairs)==len(truth)
        out["acceptedFalseReps"]+=len(times)-len(pairs)
        out["acceptedMissedReps"]+=len(truth)-len(pairs)
    keys=["attempted","eligibleFirstTwo","negativeAttempts","knownGapAttempts","abstained","accepted","acceptedOnGap","falseAcceptNegative","acceptedEligible","acceptedExactCount","acceptedCorrectFirstTwo","acceptedWrongFirstTwo","acceptedAllRepsMatched","acceptedFalseReps","acceptedMissedReps"]
    result={k:out[k] for k in keys}
    result["correctFirstTwoCoverageAllEligible"]=round(out["acceptedCorrectFirstTwo"]/max(1,out["eligibleFirstTwo"]),4)
    result["correctFirstTwoAmongAcceptedEligible"]=round(out["acceptedCorrectFirstTwo"]/max(1,out["acceptedEligible"]),4)
    return result
def count_metrics(labels,rows):
    out=collections.Counter(attempted=len(labels))
    for case,t in labels.items():
        expected=t["expected"];pred=rows[case]
        out["expectedReps"]+=expected;out["positiveAttempts"]+=expected>0;out["negativeAttempts"]+=expected==0
        if pred is None:out["abstained"]+=1;continue
        out["accepted"]+=1;out["acceptedPredictedReps"]+=len(pred)
        out["acceptedExactCount"]+=len(pred)==expected
        out["acceptedPositive"]+=expected>0
        out["falseAcceptNegative"]+=expected==0
        out["acceptedAbsCountError"]+=abs(len(pred)-expected)
    return {k:out[k] for k in ["attempted","positiveAttempts","negativeAttempts","expectedReps","abstained","accepted","acceptedPredictedReps","acceptedExactCount","acceptedPositive","falseAcceptNegative","acceptedAbsCountError"]}
def self_test():
    labels={"x":{"repEndS":[2.,4.,6.]}}
    rows={"x":[{"endS":1.},{"endS":4.},{"endS":6.}]}
    m=ident_metrics(labels,rows)
    assert m["acceptedExactCount"]==1 and m["acceptedWrongFirstTwo"]==1 and m["acceptedCorrectFirstTwo"]==0
    assert ident_metrics(labels,{"x":None})["abstained"]==1
def main():
    parser=argparse.ArgumentParser();parser.add_argument("kind",choices=["synthetic","public","frozen"]);parser.add_argument("labels",type=Path);parser.add_argument("predictions",type=Path);args=parser.parse_args();self_test()
    predictions=read_jsonl(args.predictions)
    if args.kind=="public":
        data=json.loads(args.labels.read_text());labels={l["caseId"]:l for l in data["labels"]};groups={c:c.rsplit("-",1)[0] for c in labels}
        assert len(labels)==48 and sum(l["expected"] for l in labels.values())==269 and len(data["excluded"])==1
        subsets={"target-press":{c:l for c,l in labels.items() if l["route"]=="bench"},"wrong-squat":{c:l for c,l in labels.items() if l["route"]=="squat"}}
        fn=count_metrics
    else:
        labels=read_jsonl(args.labels);assert all(l["synthetic"] for l in labels.values())
        groups={c:l.get("groupId",c) for c,l in labels.items()}
        if args.kind=="synthetic":assert len(labels)==360
        else:assert len(labels)==108
        subsets={"all":labels}
        if args.kind=="synthetic":
            subsets["target-route"]={c:l for c,l in labels.items() if l["routeKind"]=="target"}
            subsets["wrong-route"]={c:l for c,l in labels.items() if l["routeKind"]=="wrong-route"}
        for scenario in sorted(set(l["scenario"] for l in labels.values())):
            subsets["scenario/"+scenario]={c:l for c,l in labels.items() if l["scenario"]==scenario and l.get("routeKind","target")=="target"}
        fn=ident_metrics
    assert set(labels)==set(predictions)
    results,reasons=decisions(predictions,groups)
    summary={"kind":args.kind,"caseCount":len(labels),"agreementReasonCounts":reasons,"notes":"Research only. Synthetic time truth is analytic; public data has counts only. Exact product recognition and real first-two velocity remain unvalidated."}
    summary["groups"]={g:{k:fn(subset,rows) for k,rows in results.items() if k!="exclusiveConsensus" or args.kind!="frozen"} for g,subset in subsets.items()}
    print(json.dumps(summary,sort_keys=True,indent=2))
if __name__=="__main__":main()
