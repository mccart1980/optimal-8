// Read what the actual immutable prescription contains, not the allocator's intended slot.
// This is a disclosure, not a new exercise or a performance promise.
export function powerDelivery(plan){
 if(plan?.profile?.priority!=='power'||!Array.isArray(plan.weeks))return null;
 const blocks=plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks)).filter(b=>b.kind==='power');
 const weeks=plan.weeks.filter(w=>w.sessions.some(s=>s.blocks.some(b=>b.kind==='power'))).length;
 if(blocks.length)return {limited:false,blocks:blocks.length,weeks,text:`Explosive power: ${blocks.length} prescribed power blocks across ${weeks} of ${plan.weeks.length} weeks. Recovery weeks intentionally reduce the dose.`};
 const gear=plan.equipment||[],ball=gear.includes('medball')&&gear.includes('wall'),jump=plan.profile.experience!=='new'&&gear.includes('space');
 const reason=(!ball&&!jump)?(plan.profile.experience==='new'?'For this beginner programme, dedicated power work needs a medicine ball and a suitable wall.':'The chosen equipment does not support the available power exercises.'):'The available training time and workload do not leave room for a dedicated power block.';
 return {limited:true,blocks:0,weeks:0,text:`No dedicated explosive power blocks are prescribed. ${reason} This plan uses the other suitable training work instead. Change your equipment, time or priority, or knowingly accept this limitation.`};
}
