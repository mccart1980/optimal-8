import React from 'react';
// The plan's own preparation steps, said the short way. A step that isn't listed is shown exactly as the plan wrote it.
const SHORT={
 'Easy marching or walking in a clear space; raise the pulse gently.':'March or walk, nice and easy.',
 'Easy marching or walking in a clear space.':'March or walk, nice and easy.',
 'Controlled joint movements for ankles, hips, upper back and shoulders; use a comfortable range.':'Loosen your ankles, hips, upper back and shoulders.',
 'Comfortable joint movement and easy rehearsal; stop if pain or illness worsens.':'Loosen up and practise the first exercise. Stop if pain or illness gets worse.',
 'Rehearse the first exercise unloaded, including brace, stance and breathing.':'Practise the first exercise with no weight.',
 'Use a much lighter load than intended work, practise the movement and recover; increase only when comfortable.':'much lighter than your working weight',
 'Start unloaded or with a light manageable load; rehearse safe setup and technique. Allow recovery.':'empty bar or very light, to practise the set-up',
 'Increase only to a comfortable intermediate load; rest before the next set.':'add some weight, still comfortable',
 'If still comfortable, rehearse a slightly heavier load below the intended work load. Rest before starting.':'a little heavier, still below your working weight',
 'Begin unloaded or with a very light manageable load; practise the movement and rest.':'very light, to practise the movement',
 'Use a comfortable intermediate load below the work load. Rest before starting.':'add some weight, still below your working weight',
 'Rehearse an easy version of the movement. Keep it controlled, not a work set.':'an easy version of the movement',
};
export const prepWords=cue=>SHORT[cue]||cue;
export function WarmUpGuide({session,steps=false}){
 return <>{steps?null:<p>Warm up: {session.warmUpMinutes} minutes.</p>}{session.warmUpSteps?.map((s,i)=><p key={i}>{s.minutes} min · {prepWords(s.cue)}</p>)}</>;
}
// The lighter sets that come before the first real one. A ball has no "working weight": the easy reps are gentler throws.
// Said once, in order, and gone once a set is logged.
export function RampGuide({block}){
 if(!block.rampPrep?.length)return null;
 const total=block.rampPrep.reduce((n,r)=>n+r.seconds,0);
 return <div aria-label="Before work sets"><p><strong>Build up first</strong> · about {total<60?total+' seconds':Math.round(total/30)/2+' min'} with rests, not logged</p><ol style={{margin:'4px 0 0',paddingLeft:22,lineHeight:1.4}}>{block.rampPrep.map((r,i)=><li key={i}>{r.reps} easy reps{block.unilateral?' each side':''}: {/^ball-/.test(block.id)?'gentle throws with the same light ball':prepWords(r.cue)}</li>)}</ol></div>;
}
