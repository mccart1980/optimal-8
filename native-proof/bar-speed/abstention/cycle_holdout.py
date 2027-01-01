#!/usr/bin/env python3
"""Independent cycle comparator holdout, frozen before new comparator results. Synthetic only."""
import argparse, json, math, random
from pathlib import Path
LIFTS={"bench":.34,"squat":.53,"tbdl":.51}
CASES=["sticking-first","sticking-second","long-sticking","failed-then-real","failed-only","quick-short","unrack-then-real","gap","variable"]
def build(lift,scenario,index):
    rng=random.Random(904139+sum(map(ord,lift))*101+index*1009)
    rate=(80,100,125,100)[index]
    phases=[]; labels=[]; speeds=[]; elapsed=0.
    def add(duration,displacement=0,mode="rest"):
        nonlocal elapsed
        phases.append((elapsed,elapsed+duration,displacement,mode));elapsed+=duration
    add(1.7+.37*index)
    if scenario=="failed-only":
        if lift!="tbdl":add(1.1,-LIFTS[lift],"cos");add(.3)
        for _ in range(3):
            d=LIFTS[lift]*rng.uniform(.18,.45)
            add(.48,d,"cycloid");add(.08+.10*index);add(.42,-d,"cos");add(.7)
    else:
        if scenario=="unrack-then-real":
            add(.42,.10+.035*index,"cycloid");add(.4+.17*index)
            if lift=="tbdl":add(.55,-(.10+.035*index),"cos");add(.85)
        for rep in range(3+index%3):
            d=LIFTS[lift]*rng.uniform(.72,1.20)
            if scenario=="quick-short":d*=rng.uniform(.58,.82)
            u=rng.uniform(.53,1.15)
            if "sticking" in scenario or scenario=="variable":u*=1+rep*.22
            if scenario=="quick-short":u=rng.uniform(.27,.46)
            down=rng.uniform(.8,1.6)
            pause=rng.uniform(.03,.5)
            rest=rng.uniform(.04,.45) if scenario!="quick-short" else rng.uniform(.05,.10)
            if scenario=="quick-short":down=rng.uniform(.32,.48);pause=.03
            def up():
                start=elapsed
                if "sticking" in scenario:
                    frac=rng.uniform(.63,.78) if scenario=="sticking-first" else rng.uniform(.22,.37)
                    duration=rng.uniform(.32,.48) if scenario=="sticking-first" else rng.uniform(.52,.68)
                    pause=(.69+.09*index) if scenario=="long-sticking" else (.05+.12*index)
                    add(u*duration,d*frac,"cycloid");add(pause);add(u*(1-duration),d*(1-frac),"cos")
                else:add(u,d,"cos" if scenario=="half-sine" else "cycloid")
                labels.append(elapsed);speeds.append(d/(elapsed-start))
            def partial():
                if scenario=="failed-then-real" and rep==0:
                    frac=rng.uniform(.22,.43)
                    add(.31,d*frac,"cycloid");add(.11);add(.46,-d*frac,"cos");add(.63)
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
        drift=.08+.14*math.sin(.37*t+index)+.025*t/elapsed
        noise=rng.gauss(0,.055+.015*index)
        tilt=.17*math.sin(.65*t)+.13*math.sin(2.7*t+index)
        rot=.16+.14*abs(math.cos(2.2*t+index))
        if scenario=="walk":rot+=.9*abs(math.sin(4*t))
        if scenario!="gap" or not 3.05<=t<3.18:
            rows.append([round(t,6),round(acc+drift+noise,6),round(rot,6),round(math.sin(tilt),8),round(-math.cos(tilt),8),0])
        t+=(1/rate)*rng.uniform(.88,1.12)
    case=f"cycle-holdout-{lift}-{scenario}-{index}"
    return {"caseId":case,"lift":lift,"samples":rows},{"caseId":case,"lift":lift,"repEndS":labels,"trueMeanMps":speeds,"scenario":scenario,"synthetic":True,"expectedWithhold":scenario=="gap"}
def main():
    p=argparse.ArgumentParser();p.add_argument("directory",type=Path);a=p.parse_args().directory;a.mkdir(parents=True,exist_ok=True)
    with (a/"samples.jsonl").open("w") as f,(a/"labels.jsonl").open("w") as g:
        for lift in LIFTS:
            for scenario in CASES:
                for index in range(4):
                    s,l=build(lift,scenario,index)
                    f.write(json.dumps(s,separators=(",",":"))+"\n");g.write(json.dumps(l,separators=(",",":"))+"\n")
if __name__=="__main__":main()
