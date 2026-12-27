import {it,expect} from 'vitest';
import {rosterStatus,rosterOverview} from './coach-roster-summary.js';

const today='2027-01-06';
const none={athlete:'a',assignments:[],completion:[]};
const waiting={athlete:'b',assignments:[{id:'1',planRef:'p',effective:'2027-01-11',accepted:null}],completion:[]};
const running={athlete:'c',assignments:[{id:'2',planRef:'p',effective:'2027-01-04',accepted:1},{id:'3',planRef:'q',effective:'2027-03-29',accepted:null}],
 completion:[{assignment:'2',session:'s2',day:'2027-01-07',completed:false},{assignment:'2',session:'s1',day:'2027-01-04',completed:true}]};
const future={athlete:'d',assignments:[{id:'4',planRef:'p',effective:'2027-01-11',accepted:1}],completion:[]};

it('states only what the roster shows, in plain words, for each kind of athlete',()=>{
 expect(rosterStatus(none,today)).toMatchObject({state:'no-programme',line:'No programme proposed yet.'});
 expect(rosterStatus(waiting,today)).toMatchObject({state:'waiting',line:'Waiting for the athlete to accept the programme proposed for 2027-01-11.'});
 expect(rosterStatus({...waiting,assignments:[...waiting.assignments,{id:'9',planRef:'q',effective:'2027-02-01',accepted:null}]},today).line).toBe('Waiting for the athlete to accept 2 proposed programmes.');
 expect(rosterStatus(running,today)).toMatchObject({state:'accepted',
  line:'Accepted programme from 2027-01-04. 1 more proposal is waiting for the athlete. Last shared report: 2027-01-07 (reported not done). 1 done, 1 reported not done in total.'});
 expect(rosterStatus(future,today).line).toBe('Accepted programme starts 2027-01-11. No workout reports shared yet.');
});

it('picks the accepted programme that has begun, never a later one, and never calls a programme running',()=>{
 const two={assignments:[{id:'1',effective:'2026-10-05',accepted:1},{id:'2',effective:'2027-01-04',accepted:1},{id:'3',effective:'2027-03-29',accepted:1}],completion:[]};
 expect(rosterStatus(two,today).programme).toBe('Accepted programme from 2027-01-04.');
 expect(rosterStatus(two,'not-a-date').programme).toBe('Accepted programme from 2027-03-29.');
 for(const m of [none,waiting,running,future,two])expect(rosterStatus(m,today).line).not.toMatch(/running|on track|behind|missed/i);
});

it('ignores malformed rows instead of inventing a status, and summarises the roster',()=>{
 expect(rosterStatus(null,today)).toMatchObject({state:'no-programme'});
 expect(rosterStatus({assignments:[{effective:'soon',accepted:1},null],completion:[{day:'x',completed:true}]},today)).toMatchObject({state:'no-programme',report:''});
 // A done mark with no usable date is never described as "no reports".
 expect(rosterStatus({assignments:[{id:'1',effective:'2027-01-04',accepted:1}],completion:[{completed:true}]},today).line).toBe('Accepted programme from 2027-01-04.');
 expect(rosterOverview([],today)).toBe('');
 expect(rosterOverview([none],today)).toBe('1 athlete · 0 with an accepted programme · 0 waiting to accept · 1 with no programme');
 expect(rosterOverview([none,waiting,running,future],today)).toBe('4 athletes · 2 with an accepted programme · 1 waiting to accept · 1 with no programme');
});
