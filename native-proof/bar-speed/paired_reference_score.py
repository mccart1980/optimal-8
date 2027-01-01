#!/usr/bin/env python3
"""Private, paired same-repetition reference scorer.
Only test synthetic fixtures in CI. Real athlete files must remain local.
This is an engineering acceptance report, not medical/device certification.
Never infer reference values from the Watch predictions or from unpaired sets.
"""
import argparse,json,math,statistics
from collections import defaultdict
from pathlib import Path
from score_replay import match_ordered,checked_times,read_jsonl

CHANNELS=("legacy","experimental","continuousReplay","phaseReplay","cycleReplay")
LIFTS=("bench","squat","tbdl")
BANDS=("light","moderate","heavy")
REFERENCE_TYPES=("linear-position-transducer","validated-bar-imu")
TOLERANCE=.25
MAX_SYNC_ERROR=.05
def finite_speed(x):
    return type(x) in (int,float) and math.isfinite(x) and 0<x<8
def finite_number(x,lo,hi):
    return type(x) in (int,float) and math.isfinite(x) and lo<=x<=hi
def errors(xs):
    if not xs:return {"n":0,"maeMps":None,"biasMps":None,"loa95Mps":None}
    bias=statistics.mean(xs)
    # Descriptive limits. Repeated reps within participants are not independent.
    sd=statistics.stdev(xs) if len(xs)>1 else None
    return {"n":len(xs),"maeMps":statistics.mean(map(abs,xs)),"biasMps":bias,"loa95Mps":[bias-1.96*sd,bias+1.96*sd] if sd is not None else None}
def validate_label(label):
    lift=label.get("lift");band=label.get("loadBand")
    if lift not in LIFTS or band not in BANDS or not finite_number(label.get("loadKg"),0,1000):raise ValueError("Invalid lift/load")
    participant=label.get("participant")
    if not isinstance(participant,str) or not participant or len(participant)>80:raise ValueError("Missing pseudonymous participant key")
    if type(label.get("synthetic")) is not bool:raise ValueError("Declare synthetic or physical reference explicitly")
    kind=label.get("attemptKind")
    if kind not in ("paired","gap","negative"):raise ValueError("Unknown attempt kind")
    times=checked_times(label.get("repEndS"))
    means=label.get("referenceMeanMps")
    if not isinstance(means,list) or len(means)!=len(times) or not all(map(finite_speed,means)):raise ValueError("Missing same-rep velocity labels")
    ref=label.get("reference")
    if not isinstance(ref,dict) or ref.get("sameReps") is not True or ref.get("definition")!="mean-concentric" or not finite_number(ref.get("syncMaxErrorS"),0,MAX_SYNC_ERROR):
        raise ValueError("No independently synchronized same-rep reference")
    if kind=="negative":
        if times or ref.get("kind") not in (*REFERENCE_TYPES,"controlled-negative"):raise ValueError("Invalid negative control")
    elif ref.get("kind") not in REFERENCE_TYPES or not times:
        raise ValueError("Paired reference must be independent velocity hardware")
    return lift,band,kind,times,means
def prediction(p,channel,lift):
    if p is None:return [],[],True
    if p.get("lift")!=lift:raise ValueError("Predicted lift mismatch")
    raw=p.get(channel)
    if not isinstance(raw,list) or len(raw)>100:raise ValueError("Invalid predictions")
    reps=raw if channel=="legacy" else [r["filtered"] for r in raw]
    times=checked_times([r["endS"] for r in reps])
    means=[r.get("meanMps") for r in reps]
    if not all(map(finite_speed,means)):raise ValueError("Invalid wrist estimates")
    key={"continuousReplay":"continuousReplayWithheld","phaseReplay":"phaseReplayWithheld","cycleReplay":"cycleReplayWithheld"}.get(channel,"experimentalWithheld")
    withheld=p.get(key) is not False or p.get("timingScorable") is not True
    return times,means,withheld
def score_case(label,p,channel):
    lift,band,kind,truth,reference=validate_label(label)
    times,means,withheld=prediction(p,channel,lift)
    accepted=not withheld
    base={"lift":lift,"band":band,"participant":label["participant"],"kind":kind,"attempted":1,
      "paired":int(kind=="paired"),"gap":int(kind=="gap"),"negative":int(kind=="negative"),
      "withheld":int(withheld),"missingPrediction":int(p is None),"gapObserved":int(kind=="gap" and p is not None),"negativeObserved":int(kind=="negative" and p is not None),"labelled":len(truth) if kind=="paired" else 0,
      "matches":0,"missed":len(truth) if kind=="paired" else 0,"false":0,"countExact":0,
      "eligibleFirstTwo":int(kind=="paired" and len(truth)>=2),"correctFirstTwo":0,
      "unsafeControlNumeric":int(kind!="paired" and accepted and bool(times)),
      "repErrors":[],"firstTwoErrors":[]}
    if kind!="paired" or withheld:return base
    pairs=match_ordered(truth,times,TOLERANCE)
    exact=len(truth)==len(times)
    first_ok=exact and len(truth)>=2 and (0,0) in pairs and (1,1) in pairs
    base.update(matches=len(pairs),missed=len(truth)-len(pairs),false=len(times)-len(pairs),countExact=int(exact),
      correctFirstTwo=int(first_ok),repErrors=[means[j]-reference[i] for i,j in pairs],
      firstTwoErrors=[statistics.mean(means[:2])-statistics.mean(reference[:2])] if first_ok else [])
    return base
COUNTS=("attempted","paired","gap","negative","withheld","missingPrediction","gapObserved","negativeObserved","labelled","matches","missed","false","countExact","eligibleFirstTwo","correctFirstTwo","unsafeControlNumeric")
def summary(rows):
    totals={k:sum(r[k] for r in rows) for k in COUNTS}
    d=totals["eligibleFirstTwo"]
    totals["firstTwoCoverage"]=totals["correctFirstTwo"]/d if d else None
    totals["participants"]=len({r["participant"] for r in rows if r["kind"]=="paired"})
    totals["matchedRepErrors"]=errors([v for r in rows for v in r["repErrors"]])
    totals["firstTwoSetErrors"]=errors([v for r in rows for v in r["firstTwoErrors"]])
    return totals
def assess(labelset,preds,channel):
    if set(preds)-set(labelset):raise ValueError("Prediction not present in reference manifest")
    rows=[score_case(l,preds.get(k),channel) for k,l in labelset.items()]
    groups=defaultdict(list)
    for r in rows:
        groups[r["lift"]+"/"+r["band"]].append(r)
    bygroup={k:summary(groups[k]) for k in sorted(groups)}
    all_=summary(rows)
    # Candidate engineering screen only, declared in advance. A general
    # product claim needs broader representative users, hardware, and review.
    # Nine lift/load cells must each have 30 eligible paired sets and at
    # least five participants, 90% correct first-two coverage, and set-level
    # mean error tolerances. These are explicit engineering targets, not
    # published clinical or regulatory standards.
    screens={}
    for lift in LIFTS:
        for band in BANDS:
            k=lift+"/"+band;r=bygroup.get(k,summary([]));e=r["firstTwoSetErrors"]
            limits=e["loa95Mps"]
            screens[k]={"adequateSample":r["eligibleFirstTwo"]>=30 and r["participants"]>=5,
                "coverage":r["firstTwoCoverage"] is not None and r["firstTwoCoverage"]>=.90,
                "setError":limits is not None and e["maeMps"]<=.05 and abs(e["biasMps"])<=.03 and limits[0]>=-.10 and limits[1]<=.10,
                "noUnsafeControl":r["unsafeControlNumeric"]==0}
    evidence_type="synthetic" if any(l.get("synthetic") is True for l in labelset.values()) else "declared-physical-reference"
    all_pass=all(all(v.values()) for v in screens.values()) and all_["unsafeControlNumeric"]==0 and all_["gapObserved"]>=9 and all_["negativeObserved"]>=9
    return {"notice":"Descriptive, matched same-rep error; no automatic load advice. Physical provenance must be independently checked. This screen is not certification.",
        "referenceType":evidence_type,"channel":channel,"timingToleranceS":TOLERANCE,"maxSyncErrorS":MAX_SYNC_ERROR,
        "overall":all_,"byLiftLoad":bygroup,"engineeringScreen":screens,
        "meetsProposedEngineeringScreen":all_pass and evidence_type!="synthetic",
        "aggregateOnly":True}
def self_test():
    ref={"kind":"linear-position-transducer","sameReps":True,"definition":"mean-concentric","syncMaxErrorS":.01}
    def label(i,kind="paired",times=[1,2,3],means=[.5,.6,.4]):
        return {"caseId":i,"lift":"bench","loadBand":"light","loadKg":40,"participant":"invented","attemptKind":kind,"repEndS":times,"referenceMeanMps":means,"reference":ref,"synthetic":True}
    def pred(times,means,withheld=False):
        return {"lift":"bench","timingScorable":True,"continuousReplayWithheld":withheld,"continuousReplay":[{"filtered":{"endS":t,"meanMps":v}} for t,v in zip(times,means)]}
    labs={s["caseId"]:s for s in (label("good"),label("ghost"),label("missing"),label("gap","gap"),label("negative","negative",[],[]))}
    preds={"good":pred([1,2,3],[.55,.65,.4]),"ghost":pred([.2,2,3],[.5,.6,.4]),"gap":pred([1,2,3],[.5,.6,.4],True),"negative":pred([2],[.5])}
    x=assess(labs,preds,"continuousReplay")
    assert x["overall"]["eligibleFirstTwo"]==3 and x["overall"]["correctFirstTwo"]==1
    assert abs(x["overall"]["firstTwoSetErrors"]["biasMps"]-.05)<1e-9
    assert x["overall"]["unsafeControlNumeric"]==1 and x["overall"]["withheld"]==2 and x["overall"]["missingPrediction"]==1
    assert not x["meetsProposedEngineeringScreen"]
    bad=label("bad");bad["reference"]={**ref,"sameReps":False}
    try:validate_label(bad);raise AssertionError("unpaired label accepted")
    except ValueError:pass
    print("Paired reference proof: chronological identity, missing denominator, unsafe control, bias and no synthetic acceptance passed.")
def main():
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");p.add_argument("--labels",type=Path);p.add_argument("--predictions",type=Path);p.add_argument("--channel",choices=CHANNELS,default="continuousReplay");a=p.parse_args()
    if a.self_test:self_test();return
    if not a.labels or not a.predictions:p.error("Supply independent local label and prediction JSONL files")
    print(json.dumps(assess(read_jsonl(a.labels),read_jsonl(a.predictions),a.channel),indent=2,allow_nan=False))
if __name__=="__main__":main()
