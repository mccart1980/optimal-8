from pathlib import Path
import json,sys,time
c=Path(sys.argv[1]);assert "CoreSimulator" in c.parts and "Devices" in c.parts
p=c/"Library/Application Support/FighterRecords/records-v1.json"
d=json.loads(p.read_text());assert d["version"]==1
v=d["values"];st=json.loads(v["o8s-settings"]);assert st["welcome"] is True
inputs={"booked":False,"spp":True}
st.update({"welcome":False,"ageGiven":35,"v12":True,"v16":True,"start":"2026-12-21","plans":[{"from":"2026-12-21","made":"2026-12-21","inputs":inputs}],"season":inputs,"athleteProfile":{"age":35,"gender":"male","height":180,"weight":80,"discipline":"boxing","experience":"experienced"},"sound":False})
for key,value in {"settings":st,"migrated":True,"log":{"mSw1-mon-wkend":{"ts":int(time.time()*1000)-86400000,"at":"10:00"}},"reminder-proof-fixture":True}.items():v["o8s-"+key]=json.dumps(value)
p.write_text(json.dumps(d))
