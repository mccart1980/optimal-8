#!/usr/bin/env python3
"""Analytic, deterministic wrist-vertical-motion stress fixtures, NOT human evidence.
Independent concentric-end annotations derive from phase durations, never detector output.
No camera, external dataset, identifier, or private data.
"""
import argparse
import json
import math
import random
from pathlib import Path

DT=0.01
LIFTS={"bench":0.36,"squat":0.52,"tbdl":0.48}
# Prespecified scenario grid. Concentric speed is displacement/duration;
# timestamps are relative to the first sample, not wall-clock time.
SCENARIOS={
    "normal":(0.7,1.0,0.12,0.30,0.0,0.025,0.05),
    "fast":(0.35,0.75,0.05,0.18,0.0,0.035,0.05),
    "slow":(2.5,2.0,0.18,0.30,0.0,0.035,0.05),
    "paused":(0.75,1.25,1.25,0.55,0.0,0.035,0.05),
    "continuous":(0.65,0.85,0.0,0.0,0.0,0.035,0.05),
    "drift":(0.85,1.25,0.15,0.20,0.10,0.07,0.12),
    "mixed":(0.8,1.35,0.25,0.25,0.07,0.09,0.20),
    "dropout":(0.7,1.0,0.12,0.30,0.0,0.025,0.05),
}

def build(lift, scenario, variant):
    rng=random.Random(260101 + 100*list(LIFTS).index(lift)+variant)
    rows=[]; truth=[]; speeds=[]; t=0.; dist=LIFTS[lift]
    up,down,pause,rest,bias,noise,tilt=SCENARIOS.get(scenario,SCENARIOS["normal"])
    def sample(a, motion=0):
        nonlocal t
        z=tilt*math.sin(t*0.95)+motion
        rows.append([round(t,5),round(a+bias*(1+0.3*math.sin(t*.6))+rng.gauss(0,noise),6),
                     round(abs(tilt*.95*math.cos(t*.95))+0.04,6),
                     round(math.sin(z),8),round(-math.cos(z),8),0])
        t+=DT
    def idle(seconds):
        for _ in range(round(seconds/DT)): sample(0)
    def phase(displacement,duration):
        # quintic minimum-jerk position, zero speed and acceleration at both ends
        n=max(1,round(duration/DT)); duration=n*DT
        for k in range(n):
            u=k/n
            sample(displacement*(60*u-180*u*u+120*u*u*u)/(duration*duration))
    idle(2.5)
    if scenario=="quiet":
        idle(14)
    elif scenario=="wrist-wave":
        for i in range(1400):
            sample(2.6*math.sin(i*.061), .65*math.sin(i*.063))
            rows[-1][2]=round(abs(2.7*math.cos(i*.063))+0.6,6)
    elif scenario=="rack-adjust":
        phase(dist,0.8); idle(1.5);phase(-dist,0.8);idle(4)
    else:
        # Last rep slower in the mixed case, range differs modestly by fixture.
        reps=3+variant
        for i in range(reps):
            scale=1 + (variant-1)*.13 + (rng.random()-.5)*.10
            d=dist*scale
            slow=up*(1+i*.36 if scenario=="mixed" else 1)
            speeds.append(d/(round(slow/DT)*DT))
            if lift=="tbdl":
                phase(d,slow); truth.append(round(t,3));idle(pause);phase(-d,down)
            else:
                phase(-d,down);idle(pause);phase(d,slow);truth.append(round(t,3))
            idle(rest)
    idle(2.5)
    if scenario=="dropout":
        # Remove 120ms strictly inside a real movement. Must withhold continuous result.
        rows=[x for x in rows if not 3.0<=x[0]<3.12]
    case=f"{lift}-{scenario}-{variant}"
    return {"caseId":case,"lift":lift,"samples":rows},{"caseId":case,"lift":lift,"repEndS":truth,"trueMeanMps":speeds,"scenario":scenario,"synthetic":True,"expectedWithhold":scenario=="dropout"}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("directory",type=Path)
    args=p.parse_args();args.directory.mkdir(parents=True,exist_ok=True)
    with (args.directory/"samples.jsonl").open("w") as f,(args.directory/"labels.jsonl").open("w") as g:
        for lift in LIFTS:
            for scenario in [*SCENARIOS,"quiet","wrist-wave","rack-adjust"]:
                for variant in range(3):
                    samples,labels=build(lift,scenario,variant)
                    f.write(json.dumps(samples,separators=(",",":"))+"\n")
                    g.write(json.dumps(labels,separators=(",",":"))+"\n")
if __name__=="__main__":main()
