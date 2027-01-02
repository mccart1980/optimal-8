# 18 made-up films the settings were not tuned on. Run: python3 fresh_films.py
import sys,tempfile,math,numpy as np
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));import video_reference as V
rng=np.random.default_rng(20270102);E=[];first=[];n=miss=ref=0
with tempfile.TemporaryDirectory() as d:
    for k in range(18):
        lift=['bench','squat','tbdl'][k%3];rom={'bench':(.30,.45),'squat':(.45,.70),'tbdl':(.42,.60)}[lift];r0=rng.uniform(*rom);s0=r0/rng.uniform(.35,.8);reps=[(r0+rng.normal(0,.008),s0*(1+.07*i+rng.uniform(-.02,.04))) for i in range(rng.integers(3,6))]
        o=dict(plate_px=int(rng.integers(80,170)),noise=float(rng.uniform(2,11)),tilt=math.cos(math.radians(rng.uniform(0,16))),drift=float(rng.uniform(-.02,.02)),seed=1000+k)
        f=f'{d}/{k}.mp4';truth=V.film(f,reps,lift,**o)
        try: g=V.measure(f,lift)
        except V.Refused as e: ref+=1;print(k,lift,'refused',e);continue
        n+=len(truth)
        if len(g['reps'])!=len(truth): miss+=1;print(k,lift,'reps',len(g['reps']),'of',len(truth));continue
        e=[a['meanMps']-b['meanMps'] for a,b in zip(g['reps'],truth)];E+=e;first.append(np.mean(e[:2]))
E=np.array(E);print('films 18, refused',ref,', wrong count',miss,', reps',len(E),'average',round(E.mean(),3),'typical',round(E.std(ddof=1),3),'largest',round(abs(E).max(),3),'| first two: largest',round(max(map(abs,first)),3))
