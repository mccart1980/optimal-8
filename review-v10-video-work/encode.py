from pathlib import Path
import json,sys,subprocess,statistics,os
root=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve()
timing=json.loads((root/'timing.json').read_text())
frames=json.loads((root/'frames.json').read_text())
print('Stages:',len(timing['stages']),'frames',len(frames),'audios',timing['audio'])
frames=sorted((f for f in frames if (root/'recordings'/f['file']).is_file()),key=lambda f:f['t'])
if not frames: raise Exception('No video frames')
# CDP timestamp is UTC milliseconds. Preserve all actual deltas, with
# start from loaded app rather than pre-navigation white frame.
origin=timing['origin']
print('Clock origin',origin,'first frame',frames[0]['t'],'last',frames[-1]['t'])
first_stage=origin+timing['stages'][0]['timeMs']
# Trim browser boot (the immediately preceding frame shows the loaded apps).
start_index=max(0,next((i for i,f in enumerate(frames) if f['t']>=first_stage),0)-1)
frames=frames[start_index:]
start=frames[0]['t']
dur=frames[-1]['t']-start
print('Recording duration (s)',dur/1000)
if len(frames)<30 or dur<5000: raise Exception('Incomplete frame capture')
# A final still is held for 1.5 seconds (reviewer can pause).
concat=root/'review.ffconcat'
with concat.open('w') as f:
 f.write('ffconcat version 1.0\n')
 for i,frame in enumerate(frames):
  file=(root/'recordings'/frame['file']).as_posix()
  delta=(frames[i+1]['t']-frame['t'])/1000 if i+1<len(frames) else 1.5
  f.write(f"file '{file}'\nduration {max(0.001,delta):.6f}\n")
 f.write(f"file '{(root/'recordings'/frames[-1]['file']).as_posix()}'\n")
# Analyze each actual recorded track. Skip absent/zero signal.
sources=[]
for a in timing['audio']:
 path=root/a['file']
 if not path.exists() or not a.get('start') or path.stat().st_size<1000: continue
 probe=subprocess.run(['ffmpeg','-hide_banner','-i',str(path),'-af','volumedetect','-f','null','-'],capture_output=True,text=True)
 import re
 vol=re.search(r'max_volume:\s*(-?[\d.]+) dB',probe.stderr)
 print('audio',a['file'],'max dB',vol.group(1) if vol else None)
 if vol and float(vol.group(1))>-65:
  sources.append((path,a['start']-start))
print('Audio tracks included',len(sources))
args=['ffmpeg','-y','-hide_banner','-loglevel','warning','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0']
for p,d in sources: args+=['-i',str(p)]
if sources:
 filters=[]
 for idx,(p,d) in enumerate(sources,1):
  delay=f'adelay={int(d)}:all=1' if d>=0 else f'atrim=start={-d/1000:.5f},asetpts=PTS-STARTPTS'
  filters.append(f'[{idx}:a]{delay},aresample=48000[a{idx}]')
 filters.append(''.join(f'[a{i}]' for i in range(1,len(sources)+1))+f'amix=inputs={len(sources)}:duration=longest:normalize=0,alimiter=limit=0.95,apad[aout]')
 args+=['-filter_complex',';'.join(filters),'-map','0:v:0','-map','[aout]','-c:a','aac','-b:a','160k','-shortest']
else: args+=['-map','0:v:0','-an']
args+=['-vf','fps=24,scale=1240:1020:flags=lanczos,format=yuv420p','-c:v','libx264','-crf','19','-preset','fast','-threads','4','-movflags','+faststart',str(out)]
print('Encoding…')
process=subprocess.Popen(args,stdin=subprocess.PIPE)
idx=0; prev=-1; jpeg=b''
frame_count=round((dur/1000+1.5)*24)
try:
 for k in range(frame_count):
  target=start+k*1000/24
  while idx+1<len(frames) and frames[idx+1]['t']<=target: idx+=1
  if prev!=idx: jpeg=(root/'recordings'/frames[idx]['file']).read_bytes();prev=idx
  process.stdin.write(jpeg)
finally:
 process.stdin.close()
ret=process.wait()
if ret: raise Exception(f'ffmpeg returned {ret}')
print('Result',out,out.stat().st_size)
