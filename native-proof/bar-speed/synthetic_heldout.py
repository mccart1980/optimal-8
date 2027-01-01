#!/usr/bin/env python3
"""Different motion family and random seed from analytic development fixtures.
Locked before exact Swift results. Still synthetic; neither physical nor clinical validation.
"""
import argparse, json, math, random
from pathlib import Path
LIFTS={"bench":.34,"squat":.53,"tbdl":.51}
CASES=["short-range","jitter","half-sine","sticking","variable","low-rate","high-rate","intermittent","gap","quiet","walk","adjust"]
def build(lift,scenario,index):
    rng=random.Random(71139+len(lift)*1000+index)
    rate=80 if scenario=="low-rate" else 125 if scenario=="high-rate" else 100
    phases=[]; labels=[]; speeds=[]; elapsed=0.
    def add(duration,displacement=0,mode="rest"):
        nonlocal elapsed
        phases.append((elapsed,elapsed+duration,displacement,mode));elapsed+=duration
    add(2.2)
    if scenario=="quiet":add(11)
    elif scenario=="walk":
        for _ in range(16):add(.27,.055,"cos");add(.27,-.055,"cos")
    elif scenario=="adjust":add(.4,.28,"cos");add(.7);add(.4,-.28,"cos")
    else:
        for rep in range(3+index):
            d=LIFTS[lift]*rng.uniform(.82,1.16)
            if scenario=="short-range":d*=.8
            u=rng.uniform(.58,.95)
            if scenario in ("variable","sticking"):u*=1+rep*.30
            down=rng.uniform(.8,1.6)
            pause=rng.uniform(.03,.5)
            rest=rng.uniform(.04,.45) if scenario!="intermittent" else (2.8 if rep%2==0 else .10)
            def up():
                start=elapsed
                if scenario=="sticking":
                    add(u*.47,d*.55,"cos");add(.28);add(u*.53,d*.45,"cos")
                else:add(u,d,"cos" if scenario=="half-sine" else "cycloid")
                labels.append(elapsed);speeds.append(d/(elapsed-start))
            if lift=="tbdl":
                up();add(pause);add(down,-d,"cycloid")
            else:
                add(down,-d,"cycloid");add(pause);up()
            add(rest)
    add(2.3)
    rows=[];t=0.;segment=0
    while t<elapsed:
        while segment+1<len(phases) and t>=phases[segment][1]:segment+=1
        start,end,d,mode=phases[segment];duration=end-start
        u=(t-start)/duration
        if mode=="cos":acc=d*(math.pi**2/2)*math.cos(math.pi*u)/(duration**2)
        elif mode=="cycloid":acc=d*(2*math.pi)*math.sin(2*math.pi*u)/(duration**2)
        else:acc=0
        drift=.045+.07*math.sin(.41*t+index)
        noise=rng.gauss(0,.09 if scenario=="jitter" else .04)
        tilt=.13*math.sin(.8*t)+.09*math.sin(2.2*t+index)
        rot=.16+.14*abs(math.cos(2.2*t+index))
        if scenario=="walk":rot+=.9*abs(math.sin(4*t))
        if scenario!="gap" or not 3.05<=t<3.18:
            rows.append([round(t,6),round(acc+drift+noise,6),round(rot,6),round(math.sin(tilt),8),round(-math.cos(tilt),8),0])
        t+=(1/rate)*rng.uniform(.75,1.25) if scenario=="jitter" else 1/rate
    case=f"held-{lift}-{scenario}-{index}"
    return {"caseId":case,"lift":lift,"samples":rows},{"caseId":case,"lift":lift,"repEndS":labels,"trueMeanMps":speeds,"scenario":scenario,"synthetic":True,"expectedWithhold":scenario=="gap"}
def main():
    p=argparse.ArgumentParser();p.add_argument("directory",type=Path);a=p.parse_args().directory;a.mkdir(parents=True,exist_ok=True)
    with (a/"samples.jsonl").open("w") as f,(a/"labels.jsonl").open("w") as g:
        for lift in LIFTS:
            for scenario in CASES:
                for index in range(3):
                    s,l=build(lift,scenario,index)
                    f.write(json.dumps(s,separators=(",",":"))+"\n");g.write(json.dumps(l,separators=(",",":"))+"\n")
if __name__=="__main__":main()
