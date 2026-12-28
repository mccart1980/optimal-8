// The athlete, not the coach, vouches for what the athlete can do.
// Synthetic accounts only, over the real loopback service.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {harness} from './coach-test-harness.mjs';
import {planAbilities,abilitiesConfirmed,ABILITY_IDS} from '../src/coach-abilities.js';

// A set-up where the programme has to use pull-ups: the bar is the only pulling option.
const withPullUps={equipment:['pullup','pullup-ready','space']};

test('a programme that relies on an ability cannot be accepted until the athlete confirms exactly that ability',async()=>{
 const h=await harness();
 try{
  const coach=await h.account('ab-coach'),athlete=await h.account('ab-athlete'),other=await h.account('ab-other'),team=await h.team(coach,'Fictional ability team');
  await h.join(coach,team,athlete);
  const made=await h.proposed(coach,team,athlete,withPullUps);
  const mine=(await h.get(athlete,'assignments')).body.assignments.find(a=>a.id===made.id),needs=planAbilities(mine.plan.manifest);
  assert.deepEqual(needs,['pullup-ready'],'the programme uses pull-ups, so that one ability must be confirmed');
  // The coach ticked it. That is not enough.
  const bare=await h.end(athlete,'accept-assignment',{assignment:made.id,accept:true});
  assert.equal(bare.status,409);assert.match(bare.body.error,/Confirm each ability/);
  // Nor is an empty list, a different ability, an extra one, or a repeated one.
  for(const abilities of [[],['landing-ready'],['pullup-ready','landing-ready'],['pullup-ready','pullup-ready']]){
   const r=await h.end(athlete,'accept-assignment',{assignment:made.id,accept:true,abilities});
   assert.ok([400,409].includes(r.status),JSON.stringify(abilities)+' must be refused, got '+r.status);
  }
  assert.equal((await h.end(athlete,'accept-assignment',{assignment:made.id,accept:true,abilities:'pullup-ready'})).status,400);
  // Nobody else can confirm for the athlete: not the coach, not a stranger.
  for(const who of [coach,other])assert.notEqual((await h.end(who,'accept-assignment',{assignment:made.id,accept:true,abilities:['pullup-ready']})).status,200);
  assert.equal((await h.get(athlete,'assignments')).body.assignments.find(a=>a.id===made.id).accepted,null,'still waiting after every refused attempt');
  // The athlete confirms it themselves: accepted.
  const ok=await h.end(athlete,'accept-assignment',{assignment:made.id,accept:true,abilities:['pullup-ready']});
  assert.equal(ok.status,200);assert.equal(ok.body.status,'accepted');
  assert.ok((await h.get(athlete,'assignments')).body.assignments.find(a=>a.id===made.id).accepted);
  // The coach's roster shows acceptance and nothing about which abilities were confirmed.
  const roster=await h.end(coach,'roster',{team});
  assert.equal(JSON.stringify(roster.body).includes('pullup-ready'),false);
 }finally{await h.app.close();}
});

test('a programme that uses no such ability is accepted exactly as before, and one that cannot be confirmed can be declined',async()=>{
 const h=await harness();
 try{
  const coach=await h.account('ab2-coach'),athlete=await h.account('ab2-athlete'),team=await h.team(coach,'Fictional plain team');
  await h.join(coach,team,athlete);
  const plain=await h.proposed(coach,team,athlete);
  const seen=(await h.get(athlete,'assignments')).body.assignments.find(a=>a.id===plain.id);
  assert.deepEqual(planAbilities(seen.plan.manifest),[]);
  assert.equal((await h.end(athlete,'accept-assignment',{assignment:plain.id,accept:true})).status,200);
  const second=await h.proposed(coach,team,athlete,{...withPullUps,start:'2027-03-29'});
  assert.equal((await h.end(athlete,'accept-assignment',{assignment:second.id,accept:true})).status,409);
  const declined=await h.end(athlete,'assignment-decline',{assignment:second.id,confirm:true});
  assert.equal(declined.status,200);
  assert.equal((await h.get(athlete,'assignments')).body.assignments.some(a=>a.id===second.id),false);
 }finally{await h.app.close();}
});

test('the ability list comes from the exercises the programme actually uses',()=>{
 const blocks=ids=>({equipment:['pullup','pullup-ready','space','landing-ready'],weeks:[{sessions:[{blocks:ids.map(id=>({id}))}]}]});
 assert.deepEqual(planAbilities(blocks(['goblet'])),[],'ticked but unused: nothing to confirm');
 assert.deepEqual(planAbilities(blocks(['goblet','pullup'])),['pullup-ready']);
 assert.deepEqual(planAbilities(blocks(['broad-jump'])),['landing-ready'],'broad jumps are gated by the landing ability in the builder rules');
 assert.deepEqual(planAbilities({equipment:['barbell','rack','barbell-technique-ready'],weeks:[{sessions:[{blocks:[{id:'back-squat'}]}]}]}),['barbell-technique-ready']);
 assert.deepEqual(planAbilities({equipment:['barbell','rack'],weeks:[{sessions:[{blocks:[{id:'back-squat'}]}]}]}),[],'not ticked when built: nothing to confirm');
 assert.deepEqual(planAbilities(blocks(['not-in-the-catalogue'])),['pullup-ready','landing-ready'],'an unknown exercise makes the answer cautious');
 assert.deepEqual(planAbilities(null),[]);assert.deepEqual(planAbilities({weeks:[]}),[]);
 assert.equal(abilitiesConfirmed(blocks(['pullup']),['pullup-ready']),true);
 assert.equal(abilitiesConfirmed(blocks(['pullup']),[]),false);
 assert.equal(abilitiesConfirmed(blocks(['goblet']),undefined),true);
 assert.equal(ABILITY_IDS.every(a=>a.endsWith('-ready')),true);
});
