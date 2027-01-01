#!/usr/bin/env python3
"""Fresh independent synthetic challenge, frozen before any output.
Analytical phases are not real wrist or bar measurements. No private data."""
import argparse, json, math, random
from pathlib import Path
LIFTS={"bench":.34,"squat":.53,"tbdl":.51}
SCENARIOS=["normal","sticking","slow-first","unrack-then-real","partial-then-real","partial-only","rack-only","wrist-only","quiet","gap"]
def make(lift,scenario,index):
    rng=random.Random(27010217+1009*index+101*sum(map(ord,lift)))
    rate=(80,100,125,100)[index]
    phases=[]; labels=[]; velocities=[]; elapsed=0.0; d0=LIFTS[lift]
    negative=scenario in ("partial-only","rack-only","wrist-only","quiet")
    def add(duration,displacement=0,shape="cos"):
        nonlocal elapsed
        phases.append((elapsed,elapsed+duration,displacement,shape)); elapsed+=duration
    add(1.5+.2*index)
    if scenario in ("rack-only","unrack-then-real"):
        # Rack handling is not a confirmed concentric training repetition.
        d=d0*(.48+.07*index);add(.40,d,"cycloid");add(.2);add(.58,-d);add(.45)
    if scenario in ("partial-only","partial-then-real"):
        for _ in range(2 if scenario=="partial-only" else 1):
            d=d0*rng.uniform(.22,.48);add(.38,d);add(.08);add(.53,-d,"cycloid");add(.5)
    if scenario=="wrist-only":
        # Deliberately non-bar motion; wrist angle and rotation stress.
        for _ in range(4):
            add(.43,.16,"cycloid");add(.14);add(.43,-.16,"cycloid");add(.25)
    if not negative:
        for k in range(3):
            d=d0*rng.uniform(.78,1.12); up=rng.uniform(.53,1.2); down=rng.uniform(.7,1.4)
            if k==0 and scenario=="slow-first":up=rng.uniform(2.0,3.2)
            def ascend():
                start=elapsed
                if scenario=="sticking" and k==0:
                    fraction=.30+.11*index;add(up*.55,d*fraction,"cycloid");add(.18+.1*index);add(up*.45,d*(1-fraction))
                else:add(up,d,"cycloid" if k%2 else "cos")
                labels.append(elapsed);velocities.append(d/(elapsed-start))
            if lift=="tbdl":ascend();add(.18);add(down,-d,"cycloid")
            else:add(down,-d);add(.13);ascend()
            add(.18+.13*index)
    add(2.1)
    rows=[];t=0.;seg=0
    while t<elapsed:
        while seg+1<len(phases) and t>=phases[seg][1]:seg+=1
        start,end,d,shape=phases[seg];duration=end-start;v=(t-start)/duration
        acc=d*(2*math.pi)*math.sin(2*math.pi*v)/duration**2 if shape=="cycloid" else d*(math.pi**2/2)*math.cos(math.pi*v)/duration**2
        drift=.06+.11*math.sin(.33*t+index)+.02*t/elapsed
        noise=rng.gauss(0,.044+.014*index)
        tilt=.14*math.sin(.61*t)+.10*math.sin(2.5*t+index)
        rot=.12+.13*abs(math.cos(2.1*t+index))
        if scenario=="wrist-only":tilt+=.75*math.sin(4*t);rot+=1.8*abs(math.cos(4*t))
        if scenario!="gap" or not 3.01<=t<3.16:
            rows.append([round(t,6),round(acc+drift+noise,6),round(rot,6),round(math.sin(tilt),8),round(-math.cos(tilt),8),0])
        t+=(1/rate)*rng.uniform(.87,1.13)
    return rows,labels,velocities
def main():
    parser=argparse.ArgumentParser();parser.add_argument("directory",type=Path);out=parser.parse_args().directory;out.mkdir(parents=True,exist_ok=True)
    with (out/"samples.jsonl").open("w") as f,(out/"labels.jsonl").open("w") as g:
        for lift in LIFTS:
            for scenario in SCENARIOS:
                for idx in range(4):
                    rows,ends,speeds=make(lift,scenario,idx);group=f"fresh-{lift}-{scenario}-{idx}"
                    for route in LIFTS:
                        case=group+"-route-"+route
                        f.write(json.dumps({"caseId":case,"lift":route,"samples":rows},separators=(",",":"))+"\n")
                        g.write(json.dumps({"caseId":case,"groupId":group,"lift":route,"actualLift":lift,"repEndS":ends if route==lift else [],"trueMeanMps":speeds if route==lift else [],"scenario":scenario,"synthetic":True,"expectedWithhold":scenario=="gap","routeKind":"target" if route==lift else "wrong-route"},separators=(",",":"))+"\n")
    assert (out/"samples.jsonl").stat().st_size<=100_000_000
if __name__=="__main__":main()
