"""Seed/check only disposable simulator records. Never run on a real device."""
import argparse
import json
from pathlib import Path

def locate(container):
    # CoreSimulator's path contains the simulated data device. Refuse any
    # other path, even if it contains the expected Fighter local record.
    if "CoreSimulator" not in container.parts or "Devices" not in container.parts:
        raise ValueError("Only disposable CoreSimulator data is permitted")
    return container / "Library/Application Support/FighterRecords/records-v1.json"

def value(snapshot, key):
    return json.loads(snapshot["values"].get(key, "null"))

def sample(which):
    return {"mSw1-mon-squat":{"d":"2026-12-21","sets":[{"w":"100" if which=="personal" else "17",
         "r":"5","ok":True,"loggedAt":1797890000000}]}}

def run(container, action, which):
    p = locate(container)
    v=json.loads(p.read_text())
    assert v["version"] == 1
    st=value(v,"o8s-settings")
    assert st["colours"] == "fighter"
    if action=="empty":
        assert st["welcome"] is True
        assert value(v,"o8s-log") in (None,{})
        assert value(v,"o8s-notes") in (None,{})
    elif action=="seed":
        assert st["welcome"] is True
        inputs={"booked":False,"spp":True}
        st.update({"welcome":False,"start":"2026-12-21","v12":True,"v16":True,
                   "plans":[{"from":"2026-12-21","made":"2026-12-21","inputs":inputs}],"season":inputs,
                   "measurementMode":"both","sound":True,"soundMode":"loud",
                   "athleteProfile":{"gender":"male","heightUnit":"ft-in","weightUnit":"lb","age":35,
                   "height":180.3,"weight":80.25,"discipline":"boxing","experience":"experienced",
                   "compete":True,"category":"Middleweight","limit":76}})
        v["values"]["o8s-settings"]=json.dumps(st)
        v["values"]["o8s-log"]=json.dumps(sample(which))
        v["values"]["o8s-notes"]=json.dumps({"synthetic":which+"-only memo"})
        p.write_text(json.dumps(v))
    elif action=="check":
        assert st["welcome"] is False
        assert st["measurementMode"]=="both" and st["soundMode"]=="loud"
        assert st["athleteProfile"]["gender"]=="male" and st["athleteProfile"]["height"]==180.3
        assert st["athleteProfile"]["weight"]==80.25 and st["athleteProfile"]["weightUnit"]=="lb"
        assert value(v,"o8s-log")==sample(which)
        assert value(v,"o8s-notes")=={"synthetic":which+"-only memo"}
    print("PASS disposable simulator record",which,action)

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("container",type=Path)
    ap.add_argument("action",choices=("seed","check","empty"))
    ap.add_argument("which",choices=("personal","beta"))
    args=ap.parse_args()
    run(args.container,args.action,args.which)
