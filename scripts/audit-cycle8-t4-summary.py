import json, pathlib, collections
root=pathlib.Path.cwd()
leg={'back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split'}
out={}
for seed in range(17,25):
 files=[root/f'{x}-{seed}.json' for x in ['base','t4']]
 if not all(x.exists() for x in files):continue
 a,b=[json.loads(f.read_text())['result'] for f in files]
 out[f'paired-{seed}']={k:{n:round(b[k][n]-a[k][n],3) for n in ['kg','heavier','mainHeavier','numeric','benchKg']} for k in a}
for seed in [17,18]:
 files=[root/f'expanded-{x}-{seed}.json' for x in ['base','t4']]
 if not all(x.exists() for x in files):continue
 aa,bb=[{q['id']:q for q in json.loads(f.read_text())['result']} for f in files]
 assert aa.keys()==bb.keys()
 sums=collections.defaultdict(lambda:collections.Counter())
 for i,a in aa.items():
  b=bb[i];assert a['stats'].keys()==b['stats'].keys()
  assert a['weekly']==b['weekly']
  groups=['all',a['group'],'kit:'+a['kit'],f'minutes:{a["minutes"]}',f'days:{len(a["days"])}','experience:'+a['experience']]
  for g in groups:
   t=sums[g];t['profiles']+=1;t['boundarySteps']+=b['boundarySteps'];t['numericBase']+=a['numeric'];t['numericActual']+=b['numeric'];t['eligible']+=a['eligible']
  for k,x in a['stats'].items():
   y=b['stats'][k];assert x['first']==y['first']
   q=x['last']-x['first'];r=y['last']-y['first'];matches=x['exposures']==y['exposures']
   for g in groups+['frequency:'+x['frequency']]+(['equal exposure'] if matches else []):
    t=sums[g];t['lifts']+=1;t['baseKg']+=q;t['actualKg']+=r;t['kgDelta']+=r-q;t['heavierDelta']+=(r>0)-(q>0)
    if x['id'] in leg:t['legDelta']+=r-q;t['mainHeavierDelta']+=(r>0)-(q>0)
 out[f'expanded-{seed}']=dict(sums)
(root/'actual-summary.json').write_text(json.dumps(out,indent=2))
for k,v in out.items():
 print(k, json.dumps(v if k.startswith('paired') else {x:y for x,y in v.items() if x in ['all','frequency:strict-weekly','equal exposure'] or 'three hard' in x}))
