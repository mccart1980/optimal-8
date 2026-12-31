#!/usr/bin/env python3
"""Independently recompute a beta scan from raw BLE ticks.
No personal information uploaded; reference file optional, one RR value in ms per line,
exact same matched window and same uncorrected method only. Never infer normal beats.
"""
import argparse,json,math,statistics
from pathlib import Path

def independent(rr):
    if len(rr)<2 or any(not math.isfinite(x) or not 250<=x<=2500 for x in rr):
        raise ValueError("Invalid RR series")
    return {
        "rmssd_ms":math.sqrt(math.fsum((b-a)**2 for a,b in zip(rr,rr[1:]))/(len(rr)-1)),
        "mean_hr_bpm":60000/statistics.mean(rr),
        "observed_ms":math.fsum(rr),
        "intervals":len(rr),
    }

def verify(doc,reference=None):
    if doc.get("schema")!="fighter-morning-rr-audit-v1" or doc.get("protocol")!="resting-two-minute-uncorrected-rr-v1" or doc.get("ticksPerSecond")!=1024 or doc.get("quality")!="uncorrected-display-only":
        raise ValueError("Unknown capture format")
    ticks=doc["rrTicks"];count=doc["intervalCount"];elapsed=doc["recordElapsedMs"]
    if type(count) is not int or not 2<=count<=600 or len(ticks)!=count or any(type(t) is not int or not 256<=t<=2560 for t in ticks):
        raise ValueError("Invalid beat counts/ticks")
    if not math.isfinite(elapsed) or not 120000<=elapsed<=125000:
        raise ValueError("Incomplete duration")
    rr=[t*1000/1024 for t in ticks]
    calc=independent(rr)
    reported=[doc["reportedRmssdMs"],doc["reportedRestingBpm"],doc["observedMs"]]
    if any(not isinstance(x,(int,float)) or isinstance(x,bool) or not math.isfinite(x) for x in reported):
        raise ValueError("Invalid reported summary")
    if abs(calc["observed_ms"]-elapsed)>3000:
        raise ValueError("Missing beat coverage")
    error={"rmssd_ms":abs(calc["rmssd_ms"]-reported[0]),"mean_hr_bpm":abs(calc["mean_hr_bpm"]-reported[1]),"observed_ms":abs(calc["observed_ms"]-reported[2])}
    out={"independent":calc,"absolute_error":error,"coverage":{"observed_fraction":calc["observed_ms"]/elapsed,"signed_observed_minus_elapsed_ms":calc["observed_ms"]-elapsed,"complete_beat_reception_proven":False,"limitation":"BLE callbacks are locally numbered. Small upstream losses and legitimate boundary/batching effects may both pass coverage."},"calculation_pass":error["rmssd_ms"]<=.1 and error["mean_hr_bpm"]<=.1 and error["observed_ms"]<=.1,"physical_reference":"not supplied; arithmetic agreement is not hardware validation"}
    if reference is not None:
        # Match only independently recorded same beat series, no alignment guessed.
        if len(reference)!=count:
            out["reference"]={"reference_intervals":len(reference),"fighter_intervals":count,"minimum_unmatched_intervals":abs(len(reference)-count),"proposed_agreement_pass":False,"limitation":"Unequal exact-window counts cannot pass. No internal alignment or gaps guessed."}
            return out
        ref=independent(reference)
        matches=sum(abs(a-b)<=2 for a,b in zip(rr,reference))
        delta=abs(calc["rmssd_ms"]-ref["rmssd_ms"])
        hr=abs(calc["mean_hr_bpm"]-ref["mean_hr_bpm"])
        out["reference"]={"metrics":ref,"within_2ms_fraction":matches/count,"positionally_unmatched_intervals":count-matches,"rmssd_error_ms":delta,"hr_error_bpm":hr,"proposed_agreement_pass":out["calculation_pass"] and matches==count and delta<=max(2,.05*ref["rmssd_ms"]) and hr<=1,"limitation":"Same ordered window must be independently established. All paired intervals must agree within 2 ms for this conservative dual-receiver check; identical values alone cannot prove beat identity or physiological accuracy."}
    return out

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("fighter",type=Path);p.add_argument("--reference-ms",type=Path,help="Exact same beat window; uncorrected RR ms, one per line")
    a=p.parse_args();doc=json.loads(a.fighter.read_text());ref=[float(s.strip()) for s in a.reference_ms.read_text().splitlines() if s.strip()] if a.reference_ms else None
    print(json.dumps(verify(doc,ref),indent=2))
if __name__=="__main__":main()
