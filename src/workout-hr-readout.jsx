import React from 'react';
import {C,FS,RAD,SP,dsp,bdy} from './ui.jsx';
import {HelpLink} from './help-ui.jsx';
// How a recorded heart rate is shown after a workout or a timed block: two numbers, one chart, one plain line about anything
// missing. It only draws what it is given. Recording, saving and the sums belong to native-workout-heart-rate.js.
export const sourceName=kind=>kind==='chest-strap'?'Chest strap':'Apple Watch';
// What to say about how much of the time has a reading. Nothing when it's all there.
export function coverageWords(coverage,what='workout'){
 const pct=Math.max(0,Math.min(100,Math.floor((Number(coverage)||0)*100)));
 if(pct>=98)return null;
 return pct>=80?'Recorded '+pct+'% of the '+what+'.':'Only '+pct+'% of the '+what+' was recorded, so treat these as a rough guide.';
}
const whole=v=>v==null||!Number.isFinite(v)?null:Math.round(v);
function Tile({label,value}){
 return <div style={{flex:'1 1 0',minWidth:0,background:C.raise,borderRadius:RAD.s,padding:'8px 10px'}}>
  <div style={{...bdy,fontSize:FS.cap,color:C.ash}}>{label}</div>
  <div style={{...dsp,fontSize:FS.lead,fontWeight:800,color:C.chalk,lineHeight:1.15}}>{value==null?'—':value}{value==null?null:<span style={{...bdy,fontSize:FS.cap,fontWeight:600,color:C.ash,marginLeft:4}}>bpm</span>}</div>
 </div>;
}
// Average and highest, side by side. "Highest" is the highest reading seen, never called a maximum.
export function HeartRateNumbers({metrics,what='workout'}){
 const mean=whole(metrics?.mean),peak=whole(metrics?.peak),gap=coverageWords(metrics?.coverage,what);
 if(mean==null&&peak==null)return <p data-testid="hr-none" style={{...bdy,fontSize:FS.meta,color:C.ash,margin:'6px 0 0'}}>No heart rate was picked up in this {what}.</p>;
 return <div data-testid="hr-numbers" style={{marginTop:6}}>
  <div style={{display:'flex',gap:8}}><Tile label="Average" value={mean}/><Tile label="Highest" value={peak}/></div>
  {gap?<p data-testid="hr-coverage" style={{...bdy,fontSize:FS.cap,color:C.ash,margin:'6px 0 0',lineHeight:1.35}}>{gap}</p>:null}
 </div>;
}
// The engine's chart points sit on a fixed 0–250 scale. Read the beats back off them so the picture can fit the workout.
const bpmOf=y=>(120-y)/115*250;
export function chartScale(paths){
 const all=paths.flat().map(p=>bpmOf(p.y));
 if(!all.length)return null;
 let lo=Math.floor((Math.min(...all)-5)/10)*10,hi=Math.ceil((Math.max(...all)+5)/10)*10;
 if(hi-lo<40){const mid=(hi+lo)/2;lo=Math.floor((mid-20)/10)*10;hi=lo+40;}
 return {lo:Math.max(0,lo),hi};
}
// The line through the workout, drawn to fit its own highest and lowest. A break in the line is a time with no signal.
export function HeartRateChart({paths,mean,minutes}){
 const scale=chartScale(paths||[]);
 if(!scale)return null;
 const H=110,top=6,bottom=104,y=b=>bottom-(b-scale.lo)/(scale.hi-scale.lo)*(bottom-top);
 const avg=Number.isFinite(mean)&&mean>=scale.lo&&mean<=scale.hi?y(mean):null,mid=Math.round((scale.lo+scale.hi)/2);
 const label={...bdy,fontSize:FS.cap,color:C.ash,lineHeight:1};
 return <div data-testid="hr-chart" style={{marginTop:10}}>
  <div style={{display:'flex',gap:6,alignItems:'stretch'}}>
   <div aria-hidden="true" style={{display:'flex',flexDirection:'column',justifyContent:'space-between',textAlign:'right',minWidth:30}}><span style={label}>{scale.hi}</span><span style={label}>{mid}</span><span style={label}>{scale.lo}</span></div>
   <svg viewBox={'0 0 300 '+H} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label={'Heart rate through the session, between '+scale.lo+' and '+scale.hi+' beats a minute. A break in the line is a time with no signal.'} style={{flex:1,minWidth:0,display:'block',background:C.raise,borderRadius:RAD.s}}>
    {[scale.hi,mid,scale.lo].map(b=><path key={b} d={'M0 '+y(b)+'H300'} stroke={C.ring} strokeWidth="1" vectorEffect="non-scaling-stroke"/>)}
    {avg==null?null:<path d={'M0 '+avg+'H300'} stroke={C.ash} strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke"/>}
    {paths.map((path,i)=>path.length===1?<circle key={i} cx={path[0].x} cy={y(bpmOf(path[0].y))} r="2" fill={C.accent}/>:<polyline key={i} points={path.map(p=>p.x+','+y(bpmOf(p.y))).join(' ')} fill="none" stroke={C.accent} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>)}
   </svg>
  </div>
  <div aria-hidden="true" style={{display:'flex',justifyContent:'space-between',gap:8,margin:'4px 0 0 36px'}}><span style={label}>Start</span>{avg==null?null:<span style={label}>Dashed line: average</span>}<span style={label}>{Number.isFinite(minutes)&&minutes>=1?Math.round(minutes)+' min':'Finish'}</span></div>
 </div>;
}
// The one line under a recording that says where to learn more.
export function HeartRateFoot(){
 return <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,minHeight:44,marginTop:4}}><span style={{...bdy,fontSize:FS.cap,color:C.ash,lineHeight:1.35}}>Highest is the highest reading seen, not your maximum.</span><HelpLink topic="workout-hr"/></div>;
}
export const hrBox={margin:SP.x3+'px 0',padding:SP.x3,border:'1px solid '+C.ring,borderRadius:RAD.m};
