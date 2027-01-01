#!/usr/bin/env python3
"""Predeclared ambiguous synthetic motions. Not real wrist validation."""
import argparse, json, math, random
from pathlib import Path
LIFTS={"bench":.34,"squat":.53,"tbdl":.51}
CASES=["sticking-first","sticking-second","failed-then-real","failed-only","quick-short","unrack-then-real","gap"]
def build(lift,scenario,index):
    rng=random.Random(172309+len(lift)*1000+index)
    rate=100
    phases=[]; labels=[]; speeds=[]; elapsed=0.
    def add(duration,displacement=0,mode="rest"):
        nonlocal elapsed
        phases.append((elapsed,elapsed+duration,displacement,mode));elapsed+=duration
    add(2.2)
    if scenario=="failed-only":
        if lift!="tbdl":add(1.1,-LIFTS[lift],"cos");add(.3)
        for _ in range(3):
            d=LIFTS[lift]*rng.uniform(.22,.42)
            add(.40,d,"cos");add(.12);add(.50,-d,"cos");add(.8)
    else:
        if scenario=="unrack-then-real":
            add(.48,.14,"cos");add(.65)
            if lift=="tbdl":add(.55,-.14,"cos");add(.85)
        for rep in range(3+index):
            d=LIFTS[lift]*rng.uniform(.82,1.16)
            if scenario=="quick-short":d*=.67
            u=rng.uniform(.58,.95)
            if scenario.startswith("sticking"):u*=1+rep*.28
            if scenario=="quick-short":u=rng.uniform(.30,.45)
            down=rng.uniform(.8,1.6)
            pause=rng.uniform(.03,.5)
            rest=rng.uniform(.04,.45) if scenario!="quick-short" else rng.uniform(.05,.10)
            if scenario=="quick-short":down=rng.uniform(.32,.48);pause=.03
            def up():
                start=elapsed
                if scenario.startswith("sticking"):
                    frac=.65 if scenario=="sticking-first" else .35
                    duration=.40 if scenario=="sticking-first" else .60
                    add(u*duration,d*frac,"cos");add(.13+.15*index);add(u*(1-duration),d*(1-frac),"cos")
                else:add(u,d,"cos" if scenario=="half-sine" else "cycloid")
                labels.append(elapsed);speeds.append(d/(elapsed-start))
            def partial():
                if scenario=="failed-then-real" and rep==0:
                    add(.34,d*.31,"cos");add(.09);add(.40,-d*.31,"cos");add(.6)
            if lift=="tbdl":
                partial();up();add(pause);add(down,-d,"cycloid")
            else:
                add(down,-d,"cycloid");add(pause);partial();up()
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
    case=f"ambiguous-{lift}-{scenario}-{index}"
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
