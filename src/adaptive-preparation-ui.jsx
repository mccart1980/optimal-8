import React from 'react';
export function WarmUpGuide({session}){
 return <><p>Warm up: {session.warmUpMinutes} minutes.</p>{session.warmUpSteps?.map((s,i)=><p key={i}>{s.minutes} min · {s.cue}</p>)}</>;
}
export function RampGuide({block}){
 if(!block.rampPrep?.length)return null;
 return <div aria-label="Before work sets"><p>Preparation included in the planned time. Do not log preparation as work sets.</p>{block.rampPrep.map((r,i)=><p key={i}>{r.reps} easy reps{block.unilateral?' each side':''} · {r.seconds}s including recovery. {r.cue}</p>)}<p>If preparation needs more time, reduce or skip the later work rather than shorten rests.</p></div>;
}
