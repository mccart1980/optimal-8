import {it,expect,beforeEach} from 'vitest';
import {saveCoachDraft,readCoachDraft,dropCoachDraft,keepCoachDraftsFor,clearCoachDraftsExcept,hasCoachDraft,saveTeamGym,readTeamGym,DRAFT_MINUTES} from './coach-drafts.js';

beforeEach(()=>clearCoachDraftsExcept(null));
const entries={start:'2027-01-04',experience:'some',priority:'power',days:['mon','thu'],minutes:{mon:60,thu:60},usual:60,equipment:['dumbbells','pullup','pullup-ready'],combat:{sat:'hard'},combatMinutes:{sat:60}};

it('keeps only what the coach typed, never the confirmations, the preview or the approval',()=>{
 saveCoachDraft('coach-1','team-1','ath-1',{...entries,adult:true,standard:true,gearConfirmed:true,confirm:true,acceptLimited:true,draft:{plan:'x'},notes:'private'});
 const back=readCoachDraft('coach-1','team-1','ath-1');
 // Everything typed comes back except the tick about what the athlete can do.
 expect(back).toEqual({...entries,equipment:['dumbbells','pullup']});
 for(const never of ['adult','standard','gearConfirmed','confirm','acceptLimited','draft','notes'])expect(never in back).toBe(false);
 // A copy, not the same object: editing what was read cannot change what is kept.
 back.days.push('fri');expect(readCoachDraft('coach-1','team-1','ath-1').days).toEqual(['mon','thu']);
});

it('is keyed to the account, the team and the athlete',()=>{
 saveCoachDraft('coach-1','team-1','ath-1',entries);
 expect(readCoachDraft('coach-2','team-1','ath-1')).toBeNull();
 expect(readCoachDraft('coach-1','team-2','ath-1')).toBeNull();
 expect(readCoachDraft('coach-1','team-1','ath-2')).toBeNull();
 expect(hasCoachDraft('coach-1','team-1','ath-1')).toBe(true);
 saveCoachDraft('','team-1','ath-1',entries);saveCoachDraft('coach-1','team-1','',entries);
 expect(readCoachDraft('','team-1','ath-1')).toBeNull();
});

it('forgets entries after the time limit, when proposed, when the athlete leaves and when the account changes',()=>{
 const t0=1000000;
 saveCoachDraft('coach-1','team-1','ath-1',entries,t0);
 expect(readCoachDraft('coach-1','team-1','ath-1',t0+DRAFT_MINUTES*60000)).toEqual({...entries,equipment:['dumbbells','pullup']});
 expect(readCoachDraft('coach-1','team-1','ath-1',t0+DRAFT_MINUTES*60000+1)).toBeNull();
 saveCoachDraft('coach-1','team-1','ath-1',entries);dropCoachDraft('coach-1','team-1','ath-1');
 expect(hasCoachDraft('coach-1','team-1','ath-1')).toBe(false);
 saveCoachDraft('coach-1','team-1','ath-1',entries);saveCoachDraft('coach-1','team-1','ath-2',entries);saveCoachDraft('coach-1','team-9','ath-1',entries);
 keepCoachDraftsFor('coach-1','team-1',['ath-2']);
 expect(hasCoachDraft('coach-1','team-1','ath-1')).toBe(false);expect(hasCoachDraft('coach-1','team-1','ath-2')).toBe(true);expect(hasCoachDraft('coach-1','team-9','ath-1')).toBe(true);
 saveCoachDraft('coach-2','team-1','ath-2',entries);
 clearCoachDraftsExcept('coach-2');
 expect(hasCoachDraft('coach-1','team-1','ath-2')).toBe(false);expect(hasCoachDraft('coach-2','team-1','ath-2')).toBe(true);
 clearCoachDraftsExcept(null);expect(hasCoachDraft('coach-2','team-1','ath-2')).toBe(false);
});

it('remembers the team’s equipment for the next athlete but never an athlete’s own abilities',()=>{
 saveTeamGym('coach-1','team-1',{equipment:['dumbbells','pullup','pullup-ready','landing-ready','barbell-technique-ready'],usual:60});
 expect(readTeamGym('coach-1','team-1')).toEqual({equipment:['dumbbells','pullup'],usual:60});
 expect(readTeamGym('coach-2','team-1')).toBeNull();expect(readTeamGym('coach-1','team-2')).toBeNull();
 saveTeamGym('coach-1','team-1',{equipment:['bike'],usual:75});expect(readTeamGym('coach-1','team-1')).toEqual({equipment:['bike'],usual:null});
 clearCoachDraftsExcept('coach-2');expect(readTeamGym('coach-1','team-1')).toBeNull();
});
