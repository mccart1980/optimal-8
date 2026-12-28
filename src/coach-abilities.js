// Abilities a programme relies on that only the athlete can vouch for
// (for example "I can already perform 6 controlled, pain-free pull-ups").
// A coach may build a programme that assumes them, but a coach's tick is not
// the athlete's word: before accepting, the athlete confirms each one the
// programme actually uses, or declines. Shared by the app and the stand-in
// service so both read the same list from the same programme.
import {ADAPTIVE_CATALOG,equipmentLabel} from './adaptive-catalog.js';

export const ABILITY_IDS=Object.freeze(['pullup-ready','landing-ready','neck-ready','fast-stand-ready','barbell-technique-ready','push-press-ready','overhead-press-ready']);
export const isAbilityId=id=>ABILITY_IDS.includes(id);
// What the athlete reads and confirms: the app's own first-person wording.
export const abilityAthleteText=id=>equipmentLabel(id);
// What the coach reads when building: the same fact, about the athlete.
const COACH_TEXT={
 'pullup-ready':'The athlete can already perform 6 controlled, pain-free pull-ups',
 'landing-ready':'The athlete can already land and balance smoothly on two feet without pain',
 'neck-ready':'Gentle neck holds are appropriate for the athlete after professional review',
 'fast-stand-ready':'The athlete can already perform 8 pain-free controlled bodyweight squats and stand briskly',
 'barbell-technique-ready':'A qualified coach has shown the athlete safe barbell setup and they perform the chosen light barbell lifts with control, including rack safeties where needed',
 'push-press-ready':'A qualified coach has taught the athlete a light barbell push press, and they do it without pain',
 'overhead-press-ready':'The athlete has been shown a controlled light overhead press with safe setup and performs it through a comfortable, pain-free range'
};
export const abilityCoachText=id=>COACH_TEXT[id]||equipmentLabel(id);
const byId=new Map(ADAPTIVE_CATALOG.map(e=>[e.id,e]));

// Some abilities gate an exercise through the programme builder's rules
// rather than through the catalogue's equipment list. Keep this in step with
// adaptive-prescription-core.js.
const RULE_GATED={'broad-jump':['landing-ready'],'overhead-press':['overhead-press-ready']};
const usesBar=e=>(e.gear||[]).some(g=>g==='barbell'||g==='trapbar');
// The abilities this exact programme uses, in a fixed order: only ones the
// programme was built with, and only where an exercise that depends on them
// is actually in it. Barbell and trap-bar lifts count for the barbell
// technique ability whenever it was ticked. An exercise the catalogue does
// not know makes the answer cautious: every ability the programme was built
// with must then be confirmed.
export function planAbilities(manifest){
 if(!manifest||typeof manifest!=='object'||!Array.isArray(manifest.weeks))return [];
 const built=Array.isArray(manifest.equipment)?manifest.equipment.filter(isAbilityId):[];
 if(!built.length)return [];
 const used=new Set();let unknown=false;
 for(const w of manifest.weeks)for(const s of Array.isArray(w?.sessions)?w.sessions:[])for(const b of Array.isArray(s?.blocks)?s.blocks:[]){
  const e=byId.get(b?.id);
  if(!e){unknown=true;continue;}
  for(const g of [...(e.gear||[]),...(e.anyGear||[]),...(RULE_GATED[e.id]||[]),...(usesBar(e)?['barbell-technique-ready']:[])])if(isAbilityId(g)&&built.includes(g))used.add(g);
 }
 return ABILITY_IDS.filter(a=>unknown?built.includes(a):used.has(a));
}
// True when `confirmed` is exactly the set the programme needs.
export function abilitiesConfirmed(manifest,confirmed){
 const needs=planAbilities(manifest);
 if(!needs.length)return true;
 return Array.isArray(confirmed)&&confirmed.length===needs.length&&new Set(confirmed).size===needs.length&&needs.every(a=>confirmed.includes(a));
}
export const ABILITY_REFUSAL='Confirm each ability this programme relies on yourself before accepting, or decline it and ask your coach for a programme without it.';
