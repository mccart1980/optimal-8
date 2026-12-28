import {it,expect} from 'vitest';
import {rosterAttention} from './coach-attention.js';
import {twelveAthleteController,TODAY} from '../coach-gallery-dev/roster12.js';

const twelve=async()=>{const c=twelveAthleteController();return {roster:await c.coachRoster(),progress:await c.coachRosterProgress()};};

it('puts the athletes who need the coach first, most pressing first, each with a plain reason and one next step',async()=>{
 const {roster,progress}=await twelve(),view=rosterAttention(roster.members,progress,TODAY);
 expect(view.count).toEqual({needs:3,waiting:1,fine:8});
 expect(view.summary).toBe('12 athletes · 3 need you · 1 waiting on the athlete · 8 with nothing to act on');
 expect(view.sorted.slice(0,4).map(r=>[r.name,r.group,r.action])).toEqual([['Fictional D','needs','week'],['Fictional G','needs','week'],['Fictional C','needs','propose'],['Fictional F','waiting',null]]);
 expect(view.sorted[0].short).toBe('Reported “not done” at least twice in the last two weeks. Worth a conversation.');
 expect(view.sorted[2].short).toBe('Has no programme on this team. Propose one when you are ready.');
 // Every athlete appears exactly once.
 expect(new Set(view.sorted.map(r=>r.athlete)).size).toBe(12);
});

it('never calls silence a missed workout and never flags an athlete for choosing not to share',async()=>{
 const {roster,progress}=await twelve(),view=rosterAttention(roster.members,progress,TODAY);
 const h=view.rows.find(r=>r.name==='Fictional H');
 expect(h.group).toBe('fine');expect(h.notSharing).toBe(true);expect(h.short).toBe('Reports not shared. That is their choice.');
 for(const r of view.rows)expect((r.short+' '+r.reasons.map(x=>x.text).join(' ')).toLowerCase()).not.toMatch(/missed|skipped|failed/);
});

it('still works from the roster alone when the four-week answer is unavailable, and says less',async()=>{
 const {roster}=await twelve(),view=rosterAttention(roster.members,null,TODAY);
 expect(view.fromSharedWeeks).toBe(false);
 // Without shared weeks only programme facts can be stated: no programme, or waiting.
 expect(view.count).toEqual({needs:1,waiting:1,fine:10});
 expect(view.sorted[0].name).toBe('Fictional C');
});

it('copes with an empty team and with partial or odd answers',()=>{
 expect(rosterAttention([],null,TODAY).summary).toBe('');
 expect(rosterAttention(null,undefined,TODAY).rows).toEqual([]);
 const view=rosterAttention([{athlete:'x-1',assignments:[],completion:[]}],{members:[{athlete:'x-1',weeks:[],flags:[]}]},TODAY);
 expect(view.rows[0].group).toBe('fine');expect(view.summary).toBe('1 athlete · no one needs you right now · 1 with nothing to act on');
});
