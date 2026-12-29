import sys,json
from pathlib import Path
P=Path(__file__).parent
seed=int(sys.argv[1]); lanes=['c7','base','t3','boundary','boundary+t3']
D=[json.loads((P/f'joint-{seed}-{l}.json').read_text()) for l in lanes]
assert all(x['seed']==seed and not x['smoke'] and not x['perfect'] and len(x['result'])==1344 for x in D)
assert [x['source'] for x in D]==['90f2062660863e7717c9dcfbc84f0157febc6822']+['41e1d04a21bc98f0b70e9277b6d9cfb2735dd7ce']*4
maps=[{r['id']:r for r in x['result']} for x in D]
assert all(set(m)==set(maps[0]) for m in maps)
for p in maps[0]:
 assert all(tuple(m[p][k] for k in ['plannedDays','missed','amber','red','eligible'])==tuple(maps[1][p][k] for k in ['plannedDays','missed','amber','red','eligible']) for m in maps[1:])
groups=sorted({r['group'] for r in maps[0].values()})
subsets={'all':list(maps[0]),**{g:[k for k,v in maps[0].items() if v['group']==g] for g in groups},**{g+' limited kit':[k for k,v in maps[0].items() if v['group']==g and v['kit']=='dumbbells and bench'] for g in groups}}
freqs=['strict-weekly','twice-plus','changing-or-introduced']
leg={'back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split'}
def agg(rows):
 return dict(lifts=len(rows),heavier=sum(r['last']>r['first'] for r in rows),netKg=sum(r['last']-r['first'] for r in rows),mainLegLifts=sum(r['id'] in leg for r in rows),mainLegHeavier=sum(r['id'] in leg and r['last']>r['first'] for r in rows),mainLegNetKg=sum(r['last']-r['first'] for r in rows if r['id'] in leg),exposures=sum(r['exposures'] for r in rows))
result={}
for subset,ids in subsets.items():
 keys={p:set.intersection(*(set(m[p]['stats']) for m in maps)) for p in ids}
 equal={p:{k for k in keys[p] if len({m[p]['stats'][k]['exposures'] for m in maps})==1} for p in ids}
 frequency={p:{k for k in keys[p] if len({m[p]['stats'][k]['frequency'] for m in maps})==1} for p in ids}
 for p in ids:
  assert all(set(m[p]['stats'])==set(maps[1][p]['stats']) for m in maps[1:])
  for k in set(maps[1][p]['stats']):
   assert len({(m[p]['stats'][k]['id'],m[p]['stats'][k]['frequency'],m[p]['stats'][k]['exposures']) for m in maps[1:]})==1
 result[subset]={}
 for l,m in zip(lanes,maps):
  stats=[m[p]['stats'][k] for p in ids for k in keys[p]]
  matchedEq=[m[p]['stats'][k] for p in ids for k in equal[p]]
  unmatched=[m[p]['stats'][k] for p in ids for k in set(m[p]['stats'])-keys[p]]
  freqMatched=[m[p]['stats'][k] for p in ids for k in frequency[p]]
  r={'eligible':sum(m[p]['eligible'] for p in ids),'numeric':sum(m[p]['numeric'] for p in ids),'boundary':sum(m[p]['boundarySteps'] for p in ids),'t3':sum(m[p]['t3Steps'] for p in ids),'matched':agg(stats),'matchedEqualExposures':agg(matchedEq),'unmatched':agg(unmatched),'byFreq':{},'powerEveryWeek':sum(all(w['hasPower'] for w in m[p]['weekly']) for p in ids),'powerMin12EveryWeek':sum(all(w['min']>=12 for w in m[p]['weekly']) for p in ids)}
  for f in freqs:
   r['byFreq'][f]={k:sum(m[p]['byFreq'].get(f,{}).get(k,0) for p in ids) for k in ['eligible','numeric','boundary','t3']}
   r['byFreq'][f]['matchedSameFrequency']=agg([s for s in freqMatched if s['frequency']==f])
  r['changedFrequency']=agg([s for p in ids for k in keys[p]-frequency[p] for s in [m[p]['stats'][k]]])
  result[subset][l]=r
print(json.dumps(dict(seed=seed,sourceC7=D[0]['source'],sourceProgramme=D[1]['source'],sourceProgressionOverlay='cd3d4bb2674fd8419805e6d5d1cebb65b882c19e',profiles=1344,model='keyed profile/date/lift draws; strict weekly exactly one in each nine normal weeks; compare-only overlay, synthetic; all-way matched and unmatched separately',result=result),separators=(',',':')))
