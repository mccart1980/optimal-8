#!/usr/bin/env python3
"""Private standalone beta artifact -> relative-time offline detector input.
Run only on authorized locally supplied files; never CI with a real athlete file.
The output still contains raw motion. Never commit or upload it. This is a
Float32 projection, not the actual bar position or independent velocity truth.
"""
import argparse,base64,json,math,os,struct
from pathlib import Path
ROW=struct.Struct("<i5f")
MAX=25_000
def decode_trace(t):
    if not isinstance(t,dict) or t.get("version")!=1:raise ValueError("No supported pre-grid source trace")
    n=t.get("sampleCount");bad=t.get("invalidCount")
    if type(n) is not int or not 0<=n<=MAX or type(bad) is not int or not 0<=bad<=1000 or type(t.get("truncated")) is not bool:raise ValueError("Malformed trace metadata")
    data=t.get("data")
    if not isinstance(data,str) or len(data)>800_004:raise ValueError("Trace exceeds size limit")
    b=base64.b64decode(data,validate=True)
    if len(b)!=n*ROW.size:raise ValueError("Incorrect source byte count")
    rows=[]
    for micros,acc,rot,x,y,z in ROW.iter_unpack(b):
        row=[micros/1e6,acc,rot,x,y,z]
        if not all(map(math.isfinite,row)) or abs(micros)>600_000_000 or abs(acc)>200 or not 0<=rot<=100 or not .9<=math.sqrt(x*x+y*y+z*z)<=1.1:raise ValueError("Invalid source motion")
        rows.append(row)
    gaps=sum(b[0]-a[0]>.040001 for a,b in zip(rows,rows[1:]))
    nonmonotonic=sum(b[0]<=a[0] for a,b in zip(rows,rows[1:]))
    # A gap is valid evidence to replay and must be withheld by the detector.
    # Duplicate/invalid/truncated/unknown source data is not replayed as clean.
    usable=n>=2 and rows[0][0]==0 and not nonmonotonic and bad==0 and not t["truncated"]
    return rows,{"samples":n,"sourceGapCount":gaps,"invalidCallbacks":bad,"truncated":t["truncated"],"nonmonotonic":nonmonotonic,"replayable":usable}
def convert(obj):
    if not isinstance(obj,dict) or obj.get("kind")!="fighter-bar-speed-validation" or obj.get("version")!=1 or obj.get("expectedReps")!=3:raise ValueError("Not a standalone validation artifact")
    sets=obj.get("sets")
    if not isinstance(sets,list) or not 1<=len(sets)<=12:raise ValueError("Invalid standalone test count")
    cases=[];report=[]
    for i,s in enumerate(sets,1):
        if not isinstance(s,dict) or not isinstance(s.get("set"),dict) or s["set"].get("link") is not None:raise ValueError("Linked or malformed raw set")
        lift=s["set"].get("lift")
        if lift not in ("bench","squat","tbdl"):raise ValueError("Unsupported lift")
        case=f"private-test-{i}"
        try:
            rows,status=decode_trace(s.get("sourceTrace"))
        except (ValueError,TypeError) as e:
            report.append({"caseId":case,"lift":lift,"replayable":False,"reason":str(e)});continue
        report.append({"caseId":case,"lift":lift,**status})
        if status["replayable"]:cases.append({"caseId":case,"lift":lift,"samples":rows})
    return cases,report
def self_test():
    row_data=b"".join(ROW.pack(t,.2,.1,0,-1,0) for t in (0,10_000,130_000))
    trace={"version":1,"sampleCount":3,"invalidCount":0,"truncated":False,"data":base64.b64encode(row_data).decode()}
    art={"kind":"fighter-bar-speed-validation","version":1,"expectedReps":3,"sets":[{"set":{"lift":"bench"},"sourceTrace":trace}]}
    cases,report=convert(art)
    assert len(cases)==1 and report[0]["sourceGapCount"]==1 and cases[0]["samples"][2][0]==.13
    trace["invalidCount"]=1
    assert not convert(art)[0]
    trace["invalidCount"]=0;trace["truncated"]=True
    assert not convert(art)[0]
    trace["truncated"]=False;trace["data"]=base64.b64encode(row_data[:-1]).decode()
    assert not convert(art)[0]
    print("Source trace decode: gap preserved, invalid/truncated/malformed trace withheld.")
def main():
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true");p.add_argument("artifact",type=Path,nargs="?");p.add_argument("--private-output",type=Path);a=p.parse_args()
    if a.self_test:self_test();return
    if a.artifact is None or a.private_output is None:p.error("Specify local artifact and private output file")
    if a.artifact.stat().st_size>24_000_000:raise ValueError("Artifact too large")
    cases,report=convert(json.loads(a.artifact.read_text()))
    fd=os.open(a.private_output,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,"w") as f:
        for case in cases:f.write(json.dumps(case,separators=(",",":"),allow_nan=False)+"\n")
    print(json.dumps({"countsOnly":report,"replayableSets":len(cases),"notice":"No first-two or velocity validation from raw wrist signal alone."},indent=2))
if __name__=="__main__":main()
