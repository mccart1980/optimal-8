import {it,expect} from 'vitest';
import {timerSteps,BELL_KINDS} from './App.jsx';
import {adaptiveTimerPreset} from './adaptive-timing.js';
import {nativeTimerAlerts,nativeActivityState} from './native-timer-state.js';
it('runs the exact prescribed work/recovery timeline with real boxing cues and native state',()=>{
 const block={id:'engine',minutes:10,intervals:{count:3,workSeconds:120,restSeconds:120}},preset=adaptiveTimerPreset(block,'s1');
 const phases=timerSteps(preset.kind,preset.opt);
 expect(phases.map(p=>[p.t,p.s])).toEqual([['w',120],['r',120],['w',120],['r',120],['w',120]]);
 expect(phases.reduce((n,p)=>n+p.s,0)).toBe(block.minutes*60);expect(BELL_KINDS).toContain(preset.kind);
 const t={...preset,steps:phases,i:0,left:120,run:true},at=120000;
 const alerts=nativeTimerAlerts(t,at,true,0);expect(alerts.filter(x=>['round-start','round-end','timer-end'].includes(x.kind)).map(x=>x.at)).toEqual([120000,240000,360000,480000,600000]);
 expect(alerts.filter(x=>x.kind==='clacker')).toHaveLength(5);expect(nativeActivityState(t,at,true,0).remaining).toBe(600);
 expect(timerSteps('adaptive-interval',{count:3,workSeconds:0,restSeconds:120})).toEqual([]);
 expect(timerSteps('adaptive-work',{seconds:180}).map(x=>x.s)).toEqual([180]);
});
