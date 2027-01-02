#!/usr/bin/env python3
"""A bar-speed reference from an ordinary side-on phone video. Research only: nothing in the app uses it.

Why. The wrist reading cannot be called accurate until the same reps have been measured another way. A bar sensor costs
money. An ordinary video does not: a full-size plate is 0.45 m across, so the picture carries its own ruler, and the
plate's height in every frame gives the bar's speed for the very same reps.

    video_reference.py measure set.mov --lift bench [--plate-m 0.45] [--roi x,y,w,h] [--out set.json]
    video_reference.py compare set.json watch.json          (watch.json: {"reps":[{"endS":..,"meanMps":..}]})
    video_reference.py selftest

Film in the phone's NORMAL video mode at 60 frames a second, not slow motion: a shared slow-motion film is stretched in
time and every speed would be wrong. The phone stands still, side-on, level with the middle of the lift, with the whole
plate in the picture all the time.

What it does: finds the plate (the biggest round thing that moves up and down), measures how wide it is in the picture,
follows it, and reads each lifting phase from the lowest point to the top. Mean speed is the distance divided by the
time of that phase. It refuses, with the reason, rather than give a number it cannot stand behind.

On made-up films it was not tuned on (18 films, 75 reps): every rep found, average error +0.004 m/s, typical 0.015,
largest 0.048. Made-up films are kinder than real ones. Before it judges the Watch it has to be tried on a real film.

The video stays on the computer that runs this. Never commit a video, or a result from a real person, to the repository.
"""
import argparse,json,math,subprocess,sys,tempfile,os
import numpy as np
import cv2
from scipy.signal import savgol_filter

LEAST_TRAVEL={'bench':0.15,'squat':0.25,'tbdl':0.25}      # metres: shorter upward moves are not a rep
MOVING=0.015                                               # m/s: what counts as moving when looking for a phase
EDGE=0.02                                                  # the phase is timed from where the bar passes this share of its own top speed
class Refused(Exception): pass

def frames(path):
    """Grey frames with the file's own time for each one."""
    meta=json.loads(subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=avg_frame_rate,r_frame_rate,width,height','-show_entries','packet=pts_time','-of','json',path],capture_output=True,text=True,check=True).stdout)
    num,den=map(int,meta['streams'][0]['avg_frame_rate'].split('/'));fps=num/den if den else 0
    times=sorted(float(p['pts_time']) for p in meta.get('packets',[]) if p.get('pts_time') not in (None,'N/A'))
    if fps<48: raise Refused(f'The film has {fps:.0f} pictures a second. It needs 60 (at least 48).')
    if fps>125: raise Refused('This is a slow-motion film. Its clock cannot be trusted once shared. Film in normal video at 60.')
    cap=cv2.VideoCapture(path);out=[]
    while True:
        ok,f=cap.read()
        if not ok: break
        h,w=f.shape[:2];s=720/max(h,w)
        out.append(cv2.cvtColor(cv2.resize(f,None,fx=s,fy=s,interpolation=cv2.INTER_AREA) if s<1 else f,cv2.COLOR_BGR2GRAY))
    cap.release()
    if len(out)<30: raise Refused('The film is too short.')
    t=np.array(times[:len(out)]) if len(times)>=len(out) else np.arange(len(out))/fps
    return out,t-t[0],fps

def find_plate(imgs,roi=None):
    """The round thing that moves most, up and down: its centre and radius in the first picture."""
    step=max(1,len(imgs)//40);sample=[cv2.GaussianBlur(f,(5,5),0) for f in imgs[::step]];H,W=sample[0].shape
    moved=np.zeros((H,W),np.float32)
    for a,b in zip(sample,sample[1:]): moved=np.maximum(moved,cv2.absdiff(a,b).astype(np.float32))
    if roi: x,y,w,h=roi;mask=np.zeros((H,W),np.uint8);mask[y:y+h,x:x+w]=1
    else: mask=np.ones((H,W),np.uint8)
    best=None
    for k in range(0,min(len(sample),12)):
        found=cv2.HoughCircles(sample[k],cv2.HOUGH_GRADIENT_ALT,1.5,H//8,param1=200,param2=0.8,minRadius=H//24,maxRadius=int(H*0.32))
        if found is None: continue
        for x,y,r in found[0]:
            xi,yi=int(x),int(y)
            if not(0<=xi<W and 0<=yi<H) or not mask[yi,xi]: continue
            ring=np.zeros((H,W),np.uint8);cv2.circle(ring,(xi,yi),int(r),1,-1);score=float(moved[ring>0].mean())*math.sqrt(r)
            if best is None or score>best[0]: best=(score,k*step,float(x),float(y),float(r))
    if best is None: raise Refused('No full-size plate was found. Side-on, whole plate in the picture, plain background if you can.')
    return best[1:]

def width(img,x,y,r):
    """The plate's radius to a fraction of a pixel: the strongest edge along many spokes, and how round it is."""
    f=img.astype(np.float32);rs=np.arange(r*0.75,r*1.25,0.25);got=[]
    for a in np.linspace(0,2*np.pi,72,endpoint=False):
        xs,ys=x+rs*np.cos(a),y+rs*np.sin(a);v=cv2.remap(f,xs.astype(np.float32)[None],ys.astype(np.float32)[None],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[0]
        g=np.abs(np.gradient(cv2.GaussianBlur(v[None],(1,1),0)[0]));got.append((rs[int(np.argmax(g))],a))
    got=np.array(got);mid=np.median(got[:,0]);ok=got[np.abs(got[:,0]-mid)<0.06*mid]
    if len(ok)<36: raise Refused('The edge of the plate is not clear enough to measure.')
    # a circle seen slightly from one side is an ellipse: its tall axis is the true size
    A=np.c_[(ok[:,0]*np.cos(ok[:,1]))**2,(ok[:,0]*np.sin(ok[:,1]))**2];p=np.linalg.lstsq(A,np.ones(len(A)),rcond=None)[0]
    if (p<=0).any(): raise Refused('The plate does not look round from here.')
    rx,ry=1/math.sqrt(p[0]),1/math.sqrt(p[1])
    if not 0.9<rx/ry<1.05: raise Refused(f'The camera is not side-on: the plate looks {100*rx/ry:.0f}% as wide as it is tall.')
    return max(rx,ry)

def follow(imgs,k0,x,y,r):
    """The plate's centre in every picture, from the picture it was found in, forwards and back."""
    pos=np.full((len(imgs),2),np.nan);score=np.zeros(len(imgs));pad=int(r*1.08);H,W=imgs[0].shape
    def cut(f,cx,cy,p): return cv2.getRectSubPix(f,(2*p+1,2*p+1),(float(cx),float(cy)))
    base=cut(imgs[k0],x,y,pad)
    yy,xx=np.mgrid[-pad:pad+1,-pad:pad+1];disc=((xx**2+yy**2)<=(r*1.05)**2).astype(np.uint8)*255
    for way in (1,-1):
        cx,cy=x,y;vx=vy=0.0;rng=range(k0,len(imgs)) if way==1 else range(k0,-1,-1)
        for i in rng:
            reach=pad+max(14,int(abs(vy)*1.5)+10);px,py=cx+vx,cy+vy
            area=cut(imgs[i],px,py,reach);m=cv2.matchTemplate(area,base,cv2.TM_CCOEFF_NORMED,mask=disc);m=np.nan_to_num(m,nan=-1,posinf=-1,neginf=-1)
            _,s,_,(mx,my)=cv2.minMaxLoc(m);dx=dy=0.0
            if 0<mx<m.shape[1]-1: a,b,c=m[my,mx-1],m[my,mx],m[my,mx+1];d=a-2*b+c;dx=0.5*(a-c)/d if abs(d)>1e-9 else 0
            if 0<my<m.shape[0]-1: a,b,c=m[my-1,mx],m[my,mx],m[my+1,mx];d=a-2*b+c;dy=0.5*(a-c)/d if abs(d)>1e-9 else 0
            o=reach-pad;nx,ny=px+mx-o+np.clip(dx,-1,1),py+my-o+np.clip(dy,-1,1)
            score[i]=s
            if s<0.45: vx*=0.8;vy*=0.8;cx,cy=px,py;continue       # hidden for a moment: carry on where it was heading
            vx,vy=0.6*vx+0.4*(nx-cx),0.6*vy+0.4*(ny-cy);cx,cy=nx,ny;pos[i]=(nx,ny)
    return pos,score

def phases(t,h,lift):
    """Each lifting phase in a height record: where it starts and ends, how far and how fast."""
    grid=np.arange(0,t[-1],1/120);hg=np.interp(grid,t,h);win=int(0.10*120)|1;hs=savgol_filter(hg,win,2);v=savgol_filter(hg,win,2,deriv=1,delta=1/120)
    reps=[];i=0
    while i<len(v):
        if v[i]<=MOVING: i+=1;continue
        j=i
        while j<len(v) and v[j]>MOVING: j+=1
        # a sticking point: a stop of under 0.35 s part-way up is the same rep
        while True:
            k=j
            while k<len(v) and k-j<0.35*120 and -MOVING<=v[k]<=MOVING: k+=1
            if k<len(v) and k-j<0.35*120 and v[k]>MOVING and hs[j-1]-hs[i]<0.85*max(LEAST_TRAVEL[lift],hs[min(k+int(1.5*120),len(hs)-1)]-hs[i]):
                j=k
                while j<len(v) and v[j]>MOVING: j+=1
            else: break
        # Smoothing spreads a fast start and stop over more time than a slow one, so the ends scale with the rep's own speed.
        top=float(v[i:j].max());inside=np.flatnonzero(v[i:j]>max(MOVING,EDGE*top));i0,j0=i,j;i,j=i0+int(inside[0]),i0+int(inside[-1])+1
        up=hs[j-1]-hs[i];took=grid[j-1]-grid[i]
        if up>=LEAST_TRAVEL[lift] and took>0.12: reps.append({'startS':round(float(grid[i]),3),'endS':round(float(grid[j-1]),3),'travelM':round(float(up),3),'meanMps':round(float(up/took),3),'peakMps':round(top,3)})
        i=j0
    return reps,grid,v

def measure(path,lift,plate_m=0.45,roi=None):
    imgs,t,fps=frames(path);k0,x,y,r0=find_plate(imgs,roi);r=width(imgs[k0],x,y,r0);pos,score=follow(imgs,k0,x,y,r)
    lost=np.isnan(pos[:,1]);
    if lost.mean()>0.05: raise Refused(f'The plate was hidden or lost in {100*lost.mean():.0f}% of the pictures.')
    edge=lost.copy();run=0
    for v in edge: run=run+1 if v else 0; 
    gaps=np.flatnonzero(np.diff(np.r_[0,lost.astype(int),0]));
    if len(gaps) and max(b-a for a,b in zip(gaps[::2],gaps[1::2]))/fps>0.15: raise Refused('The plate was hidden for more than a sixth of a second during the set.')
    # the size again at the end: the bar must not have come nearer or gone further away
    k1=int(np.flatnonzero(~lost)[-1]);r1=width(imgs[k1],*pos[k1],r)
    if abs(r1/r-1)>0.04: raise Refused(f'The plate changed size by {100*abs(r1/r-1):.0f}%: the bar moved towards or away from the camera, or the camera moved.')
    scale=plate_m/(r+r1);h=-np.interp(t,t[~lost],pos[~lost,1])*scale
    reps,grid,v=phases(t,h,lift)
    frame_err=1/fps
    for q in reps: q['plusMinusMps']=round(q['meanMps']*math.hypot(0.02,frame_err/(q['endS']-q['startS'])),3)
    return {'kind':'fighter-video-bar-reference','version':1,'lift':lift,'pictures':len(imgs),'perSecond':round(fps,1),'plateM':plate_m,'plateRadiusPx':round(float(r),2),'metresPerPixel':round(float(scale),5),'pictureQualityMedian':round(float(np.median(score)),3),'reps':reps,'track':{'t':[round(float(a),4) for a in grid[::2]],'v':[round(float(a),3) for a in v[::2]]}}

def shift_from_tracks(ref,watch):
    """The one shift between the two clocks, from the whole movement and not from the reps either side found. None if unclear."""
    def even(tr): t=np.asarray(tr['t'],float);g=np.arange(t[0],t[-1],0.02);return t[0],np.interp(g,t,np.asarray(tr['v'],float))
    t0,a=even(ref['track']);t1,b=even(watch['track']);a=a-a.mean();b=b-b.mean()
    if min(len(a),len(b))<100: return None
    c=np.correlate(a,b,'full');ov=np.correlate(np.ones(len(a)),np.ones(len(b)),'full');c=np.where(ov>0.6*min(len(a),len(b)),c,-np.inf)/math.sqrt((a@a)*(b@b)+1e-12)
    k=int(np.argmax(c));top=c[k];away=c.copy();away[max(0,k-40):k+41]=-np.inf
    return None if top<0.7 or top-away.max()<0.05 else round(float((k-(len(b)-1))*0.02+t0-t1),3)
def compare(ref,watch,tolerance=0.35):
    """The same reps, paired by time after finding the one shift between the two clocks. Nothing is paired by order alone.
    Evenly spaced reps fit several shifts equally well when one is missing, so the shift comes from the whole movement where
    both recordings are given. From rep times alone, an answer that is not the only one is reported as unclear."""
    a=[r['endS'] for r in ref['reps']];b=[r['endS'] for r in watch['reps']]
    def pair(s):
        out=[];used=set()
        for i,x in enumerate(a):
            c=[(abs(x-(y+s)),j) for j,y in enumerate(b) if j not in used and abs(x-(y+s))<=tolerance]
            if c: e,j=min(c);used.add(j);out.append((i,j,e))
        return out
    base={'reference':len(a),'watch':len(b)}
    if not a or not b: return {**base,'paired':0,'clear':False}
    both='track' in ref and 'track' in watch;s=shift_from_tracks(ref,watch) if both else None
    if both and s is None: return {**base,'paired':0,'clear':False,'why':'The two recordings could not be lined up.'}
    if s is None:
        tried=[(len(q),-sum(p[2] for p in q),c) for c in sorted({round(x-y,2) for x in a for y in b}) for q in [pair(c)]];best=max(tried);s=best[2]
        if any(n==best[0] and abs(c-s)>tolerance and e>best[1]-0.1*best[0] for n,e,c in tried): return {**base,'paired':0,'clear':False,'why':'The reps are evenly spaced and one is missing, so which is which cannot be told from their times. Give both recordings.'}
    keep=pair(s)
    if not keep: return {**base,'paired':0,'clear':False}
    d=[watch['reps'][j]['meanMps']-ref['reps'][i]['meanMps'] for i,j,_ in keep];two=[(i,j) for i,j,_ in keep if i<2 and i==j]
    return {**base,'paired':len(keep),'clear':True,'missedByTheWatch':len(a)-len(keep),'notRealReps':len(b)-len(keep),'clockShiftS':s,'averageErrorMps':round(float(np.mean(d)),3),'typicalErrorMps':round(float(np.std(d,ddof=1)),3) if len(d)>1 else None,'largestErrorMps':round(float(np.max(np.abs(d))),3),
            'firstTwoAreTheRealFirstTwo':len(two)==2,'firstTwoErrorMps':round(float(np.mean([watch['reps'][j]['meanMps']-ref['reps'][i]['meanMps'] for i,j in two])),3) if len(two)==2 else None}

# ---------------------------------------------------------------- made-up films with a known answer
def film(path,reps,lift='bench',fps=60,size=(720,1280),plate_px=150,noise=4,tilt=1.0,hide=None,drift=0.0,seed=1,rate=None):
    rng=np.random.default_rng(seed);H,W=size;px=plate_px/0.45;dt=1/fps;T=[];hgt=[];z=0.0;tt=0.0;truth=[]
    def hold(s):
        nonlocal tt
        for _ in range(int(s*fps)): T.append(tt);hgt.append(z);tt+=dt
    def move(d,s,stick=0.0):
        nonlocal tt,z
        n=int(round(s*fps));z0=z
        for i in range(1,n+1):
            u=i/n;u=u-stick*math.sin(2*math.pi*u)/(2*math.pi);T.append(tt);z=z0+d*(u*u*(3-2*u));hgt.append(z);tt+=dt
    down_first=lift!='tbdl';hold(1.0)
    for travel,secs in reps:
        if down_first: move(-travel,1.1);hold(0.25)
        s=tt;move(travel,secs,0.35);truth.append({'startS':s,'endS':tt,'travelM':travel,'meanMps':travel/secs});hold(0.5)
        if not down_first: move(-travel,1.0);hold(0.4)
    hold(0.8);hgt=np.array(hgt);y0=H*0.55+(hgt.max()+hgt.min())/2*px
    bg=cv2.GaussianBlur(rng.integers(70,150,(H//40,W//40),np.uint8),(3,3),0);bg=cv2.resize(bg,(W,H),interpolation=cv2.INTER_CUBIC)
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','gray','-s',f'{W}x{H}','-r',str(rate or fps),'-i','-','-c:v','libx264','-crf','24','-pix_fmt','yuv420p',path],stdin=subprocess.PIPE)
    for i,z in enumerate(hgt):
        f=bg.copy();cx=W*0.45+3*math.sin(i/37);cy=y0-z*px;R=plate_px/2*(1+drift*i/len(hgt));ax=(int(R*tilt*16),int(R*16));c=(int(cx*16),int(cy*16))
        arm=np.array([[cx+R*1.2,cy],[cx+R*2.4,cy+60],[cx+R*2.1,H*0.9],[cx+R*1.0,H*0.9]],np.int32);cv2.fillPoly(f,[arm],95)          # a body that moves with it
        cv2.ellipse(f,c,ax,0,0,360,28,-1,cv2.LINE_AA,4);cv2.ellipse(f,c,(int(ax[0]*.82),int(ax[1]*.82)),0,0,360,60,10,cv2.LINE_AA,4);cv2.ellipse(f,c,(int(ax[0]*.2),int(ax[1]*.2)),0,0,360,205,-1,cv2.LINE_AA,4);cv2.putText(f,'20',(int(cx-26),int(cy-R*.45)),cv2.FONT_HERSHEY_SIMPLEX,1.1,230,3,cv2.LINE_AA)
        if hide and hide[0]<=T[i]<hide[1]: cv2.rectangle(f,(int(cx-R*1.3),0),(int(cx+R*1.3),H),110,-1)
        f=np.clip(f.astype(np.int16)+rng.normal(0,noise,f.shape).astype(np.int16),0,255).astype(np.uint8);p.stdin.write(f.tobytes())
    p.stdin.close();p.wait();return truth

def selftest():
    bad=0;errs=[]
    with tempfile.TemporaryDirectory() as d:
        sets={'bench, light to heavy':('bench',[(0.38,0.55),(0.38,0.62),(0.38,0.8),(0.37,1.1),(0.37,1.5)],{}),'squat':('squat',[(0.62,0.9),(0.62,1.0),(0.61,1.2),(0.62,1.7)],{'plate_px':120}),'trap-bar deadlift':('tbdl',[(0.52,0.8),(0.52,0.95),(0.51,1.3)],{'plate_px':130}),
              'small plate in the picture':('squat',[(0.6,1.0),(0.6,1.3)],{'plate_px':84}),'grainy film':('bench',[(0.36,0.7),(0.36,0.9),(0.36,1.3)],{'noise':12}),'camera 15 degrees off':('bench',[(0.38,0.7),(0.38,1.0)],{'tilt':math.cos(math.radians(15))}),'hidden for a tenth of a second':('bench',[(0.38,0.7),(0.38,1.0)],{'hide':(2.6,2.7)})}
        for n,(name,(lift,reps,o)) in enumerate(sets.items()):
            f=os.path.join(d,f'{n}.mp4');truth=film(f,reps,lift,seed=n+1,**o)
            try: got=measure(f,lift)
            except Refused as e: print('FAIL',name,'refused:',e);bad+=1;continue
            e=[g['meanMps']-t['meanMps'] for g,t in zip(got['reps'],truth)];ok=len(got['reps'])==len(truth) and all(abs(x)<=0.03 for x in e);errs+=e if len(got['reps'])==len(truth) else [];bad+=not ok
            print('ok  ' if ok else 'FAIL',name,'| reps',len(got['reps']),'of',len(truth),'| error m/s',[round(x,3) for x in e])
        for name,o in {'camera 35 degrees off':{'tilt':math.cos(math.radians(35))},'bar comes towards the camera':{'drift':0.12},'hidden for half a second':{'hide':(2.5,3.0)},'30 pictures a second':{'fps':30},'slow motion':{'fps':60,'rate':240}}.items():
            f=os.path.join(d,'r.mp4');film(f,[(0.38,0.7),(0.38,1.0)],**o)
            try: got=measure(f,'bench');print('FAIL',name,'was not refused',got['reps']);bad+=1
            except Refused as e: print('ok  ',name,'| refused:',e)
        # no lifting at all: a film where the plate only hangs still must give no reps
        f=os.path.join(d,'still.mp4');film(f,[(0.05,0.6),(0.04,0.5)])
        try: got=measure(f,'bench');ok=not got['reps'];bad+=not ok;print('ok  ' if ok else 'FAIL','small movements only | reps',len(got['reps']))
        except Refused as e: print('ok  ','small movements only | refused:',e)
        # comparing. Five even reps; the watch misses the first. By times alone that cannot be told from missing the last.
        ref={'reps':[{'endS':2+3*i,'meanMps':0.5-0.05*i} for i in range(5)]};w={'reps':[{'endS':r['endS']-41.2,'meanMps':r['meanMps']+0.02} for r in ref['reps'][1:]]}
        def track(off,lead,tail): t=np.arange(-lead,15+tail,0.02);v=np.zeros_like(t);[v.__iadd__((0.5-0.05*i)*1.5*np.exp(-((t-(1.6+3*i))/0.22)**2)-0.4*np.exp(-((t-(0.6+3*i))/0.3)**2)) for i in range(5)];return {'t':list(t+off),'v':list(v+np.random.default_rng(3).normal(0,0.03,len(t)))}
        c=compare(ref,w);ok=not c['clear'];bad+=not ok;print('ok  ' if ok else 'FAIL','by times alone: said to be unclear')
        c=compare({**ref,'track':track(0,1,2)},{**w,'track':track(-41.2,3,1)});ok=c['clear'] and c['paired']==4 and c['missedByTheWatch']==1 and not c['firstTwoAreTheRealFirstTwo'] and abs(c['averageErrorMps']-0.02)<1e-6;bad+=not ok;print('ok  ' if ok else 'FAIL','with both recordings: a missed first rep is never counted as the first two',{k:c.get(k) for k in ('paired','missedByTheWatch','firstTwoAreTheRealFirstTwo','averageErrorMps')})
        full={'reps':[{'endS':r['endS']-41.2,'meanMps':r['meanMps']-0.03} for r in ref['reps']]};c=compare(ref,full);ok=c['clear'] and c['paired']==5 and c['firstTwoAreTheRealFirstTwo'] and abs(c['firstTwoErrorMps']+0.03)<1e-6;bad+=not ok;print('ok  ' if ok else 'FAIL','every rep found: paired one to one, first two compared')
    print('largest error',round(max(map(abs,errs)),3),'m/s over',len(errs),'made-up reps;',bad,'failed');return bad

if __name__=='__main__':
    ap=argparse.ArgumentParser();sub=ap.add_subparsers(dest='do',required=True);m=sub.add_parser('measure');m.add_argument('film');m.add_argument('--lift',choices=list(LEAST_TRAVEL),required=True);m.add_argument('--plate-m',type=float,default=0.45);m.add_argument('--roi');m.add_argument('--out')
    c=sub.add_parser('compare');c.add_argument('reference');c.add_argument('watch');sub.add_parser('selftest');a=ap.parse_args()
    if a.do=='selftest': sys.exit(1 if selftest() else 0)
    try:
        r=measure(a.film,a.lift,a.plate_m,tuple(map(int,a.roi.split(','))) if a.roi else None) if a.do=='measure' else compare(json.load(open(a.reference)),json.load(open(a.watch)))
    except Refused as e: print('NOT MEASURED:',e);sys.exit(2)
    if a.do=='measure' and a.out: json.dump(r,open(a.out,'w'))
    print(json.dumps({k:v for k,v in r.items() if k!='track'},indent=1))
