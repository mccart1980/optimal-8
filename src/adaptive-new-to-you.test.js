import {describe,it,expect} from 'vitest';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';
import {ADAPTIVE_CATALOG,TEACHES,choosableIds,exerciseAvailable,nextPlanChoices,isChoiceId,equipmentLabel,equipmentIds} from './adaptive-catalog.js';
import {LEARN} from './youth-pathway/learn.js';
import {exercisesIn,choiceResult} from './adaptive-new-to-you.jsx';
/* Made-up adults. */
const D=['mon','tue','wed','thu','fri','sat','sun'];
const adult=(equipment,o={})=>({id:'a',version:1,start:'2027-01-04',age:30,experience:'some',days:['mon','wed','fri'],minutes:60,priority:'balanced',equipment,combat:Object.fromEntries(D.map(d=>[d,'none'])),combatMinutes:Object.fromEntries(D.map(d=>[d,0])),...o});
const HOME=['dumbbells','space','outdoor-route','bench-flat'],plan=(e,o)=>createAdaptivePrescription(adult(e,o)),byId=new Map(ADAPTIVE_CATALOG.map(e=>[e.id,e]));
describe('new to you: teach me, use another, leave it out',()=>{
 it('leaving out or swapping takes the exercise out of every week and puts another for the same movement in',()=>{const before=plan(HOME);
  for(const id of exercisesIn(before).filter(id=>['squat','hinge','push','pull','trunk'].includes(byId.get(id).pattern)))for(const kind of ['leave-','swap-']){const after=plan([...HOME,kind+id]),ids=exercisesIn(after);
   expect([id,ids.includes(id)]).toEqual([id,false]);const other=ADAPTIVE_CATALOG.some(e=>e.pattern===byId.get(id).pattern&&exerciseAvailable(e,[...HOME,kind+id]));expect([id,ids.some(x=>byId.get(x).pattern===byId.get(id).pattern)]).toEqual([id,other]);expect(()=>validateAdaptiveLedger({schema:1,plans:[after],sessions:{}})).not.toThrow();expect(choiceResult(before,after,id)).toMatch(/is out\./);}});
 it('a plan with none of these choices is the plan it always was',()=>{for(const p of ['balanced','strength','power','engine','physique'])expect(JSON.stringify(plan(HOME,{priority:p}).equipment)).toBe(JSON.stringify(HOME));});
 it('everything for one movement left out: the plan is still made, and it says there’s less of it',()=>{const pulls=ADAPTIVE_CATALOG.filter(e=>e.pattern==='pull').map(e=>'leave-'+e.id),before=plan(HOME),after=plan([...HOME,...pulls]);expect(exercisesIn(after).some(x=>byId.get(x).pattern==='pull')).toBe(false);expect(exercisesIn(after).length).toBeGreaterThan(2);expect(choiceResult(before,after,exercisesIn(before).find(x=>byId.get(x).pattern==='pull'))).toMatch(/has less of it/);
  const trunk=ADAPTIVE_CATALOG.filter(e=>e.pattern==='trunk').map(e=>'leave-'+e.id);expect(exercisesIn(plan([...HOME,...trunk])).length).toBeGreaterThan(2);});
 it('a new lifter is never handed a barbell or a pull-up in the place of what they left out',()=>{const kit=['dumbbells','space','barbell','rack','trapbar','bench-flat','pullup'],p=plan([...kit,...['goblet','db-rdl','flat-db','thigh-row','one-arm-row'].map(x=>'leave-'+x)],{experience:'new'});exercisesIn(p).forEach(id=>expect([id,byId.get(id).gear.some(g=>['barbell','trapbar','pullup'].includes(g))]).toEqual([id,false]));});
 it('left out stays left out in the next plan; another for now is asked again',()=>{expect(nextPlanChoices(['dumbbells','leave-goblet','swap-lunge','skip-running'])).toEqual(['dumbbells','leave-goblet','skip-running']);expect([isChoiceId('leave-goblet'),isChoiceId('dumbbells')]).toEqual([true,false]);expect(equipmentLabel('leave-goblet')).toBe('Leave out goblet squat');expect(equipmentLabel('swap-goblet')).toBe('Use another for now: goblet squat');});
 it('cardio and easy mobility aren’t on the list, and an id nobody knows is refused',()=>{['easy-base','moderate','cat-camel'].forEach(x=>expect(choosableIds).not.toContain(x));expect(equipmentIds).not.toContain('leave-nothing');expect(()=>plan([...HOME,'leave-nothing'])).toThrow();expect(exerciseAvailable(byId.get('goblet'),['dumbbells','leave-goblet'])).toBe(false);});
 it('teach me opens real steps, and never for a barbell lift',()=>{Object.entries(TEACHES).forEach(([id,move])=>{expect([id,!!LEARN[move],!!byId.get(id)]).toEqual([id,true,true]);expect(byId.get(id).gear.some(g=>['barbell','trapbar'].includes(g))).toBe(false);});});
});
