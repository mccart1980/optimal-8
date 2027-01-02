"""Invented fixed athlete in a disposable CoreSimulator container only."""
from pathlib import Path
import json,sys
container=Path(sys.argv[1])
assert "CoreSimulator" in container.parts and "Devices" in container.parts
p=container/"Library/Application Support/FighterRecords/records-v1.json"
data=json.loads(p.read_text())
assert data["version"]==1
values=data["values"]
st=json.loads(values["o8s-settings"])
assert st["welcome"] is True
inputs={"booked":False,"spp":True,"rounds":6,"mins":3,"rest":60,"weighIn":"before","fitness":"good","emphasis":"none"}
st.update({"ageGiven":35,"welcome":False,"start":"2026-10-05","v12":True,"v16":True,"sound":False,"colours":"fighter","plans":[{"from":"2026-10-05","made":"2026-10-05","inputs":inputs}],"season":inputs,"boxDays":{"tue":1,"thu":1},"athleteProfile":{"age":35,"gender":"male","height":180.3,"weight":80.25,"discipline":"boxing","experience":"experienced","compete":True},"base":{"hrv":60,"hr":52}})
mode=sys.argv[2] if len(sys.argv)>2 else "fixed"
assert mode in ("fixed","adaptive")
fixtures={"settings":st,"maxes":{"squat":140,"bench":100,"tbdl":180},"log":{},"done":{},"ready":{},"migrated":True,"film-proof-fixture":mode}
if mode=="adaptive":
    proof=json.loads(Path(sys.argv[3]).read_text())
    st["programmeView"]="adaptive"
    fixtures["adaptive-ledger"]=proof["backup"]
    fixtures["film-proof-adaptive-expected"]=proof["expected"]
else:
    values.pop("o8s-adaptive-ledger",None)
for key,obj in fixtures.items():
    values["o8s-"+key]=json.dumps(obj)
p.write_text(json.dumps(data))
print("Seeded invented fixed-programme simulator record.")
