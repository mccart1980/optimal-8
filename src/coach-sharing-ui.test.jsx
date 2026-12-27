import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {createHash} from 'node:crypto';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {CoachSharingPanel,CoachRetainedPanel} from './coach-sharing-ui.jsx';
afterEach(cleanup);

const sharing=(o={})=>({
 active:[{team:'team-1',name:'Share Team',relationship:'scope-1',since:Date.parse('2026-12-20T12:00:00Z'),coachCanSee:{rosterEntry:true,programmes:{pending:0,accepted:1},completions:1,results:[{session:'s1',date:'2026-12-28',detail:'set-counts',sharedAt:1}],nutrition:{active:false}}}],
 ended:[{relationship:'scope-0',endedAt:Date.parse('2026-12-01T12:00:00Z'),reason:'coach-account-deleted',plansKept:2,coachAccess:'none'}],
 pendingInvitations:1,neverShared:['individual sets','daily readiness answers','pain or health answers'],adultConfirmed:true,...o});

it('shows exactly what a coach can see, fetches nothing until opened, and withdraws only after an explicit confirmation',async()=>{
 const after=sharing();after.active[0].coachCanSee={...after.active[0].coachCanSee,results:[]};
 const controller={coachSharingMine:vi.fn().mockResolvedValueOnce(sharing()).mockResolvedValueOnce(after),coachSharingWithdraw:vi.fn().mockResolvedValue({withdrawn:true,results:1,completions:0})};
 render(<CoachSharingPanel controller={controller}/>);
 expect(controller.coachSharingMine).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
 expect(await screen.findByText('Share Team')).toBeTruthy();
 expect(screen.getByText(/Programmes: 1 accepted, 0 waiting for your decision/)).toBeTruthy();
 expect(screen.getByText(/Workouts marked done: 1\./)).toBeTruthy();
 expect(screen.getByText(/Workout results shared: 1 — 2026-12-28 \(sets done only\)\./)).toBeTruthy();
 expect(screen.getByText(/Food targets: not shared/)).toBeTruthy();
 expect(screen.getByText(/1 invitation waiting\. Nothing is shared until you accept one\./)).toBeTruthy();
 expect(screen.getByText(/Former team · The coach closed their account on .* · 2 programmes kept · Coach access: none\./)).toBeTruthy();
 expect(screen.getByText(/Never shared with any coach: individual sets, daily readiness answers, pain or health answers\./)).toBeTruthy();

 // Cancelling changes nothing.
 fireEvent.click(screen.getByRole('button',{name:'WITHDRAW SHARED RESULTS…'}));
 expect(screen.getByText(/Withdraw your shared workout results from Share Team\? You stay on the team/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CANCEL'}));
 expect(controller.coachSharingWithdraw).not.toHaveBeenCalled();

 fireEvent.click(screen.getByRole('button',{name:'WITHDRAW SHARED RESULTS…'}));
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM WITHDRAW'}));
 expect(await screen.findByText(/Withdrawn: 1 shared result and 0 done marks\. You are still on the team\./)).toBeTruthy();
 expect(controller.coachSharingWithdraw).toHaveBeenCalledTimes(1);
 expect(controller.coachSharingWithdraw).toHaveBeenCalledWith({team:'team-1',scopes:['results'],confirmed:true});
 expect(screen.getByText(/Workout results shared: 0\./)).toBeTruthy();
 expect(screen.queryByRole('button',{name:'WITHDRAW SHARED RESULTS…'})).toBeNull();
 expect(screen.getByRole('button',{name:'WITHDRAW DONE MARKS…'})).toBeTruthy();

 fireEvent.click(screen.getByRole('button',{name:'HIDE WHAT I SHARE'}));
 expect(screen.queryByText('Share Team')).toBeNull();
});

it('says plainly when no coach can see anything and reports a failed request without inventing data',async()=>{
 const controller={coachSharingMine:vi.fn().mockResolvedValueOnce(sharing({active:[],ended:[],pendingInvitations:0})).mockRejectedValueOnce(Object.assign(Error('Sign in again'),{status:401}))};
 const {rerender}=render(<CoachSharingPanel controller={controller} refreshKey="a"/>);
 fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
 expect(await screen.findByText('No coach can see anything of yours right now.')).toBeTruthy();
 rerender(<CoachSharingPanel controller={controller} refreshKey="b"/>);
 await waitFor(()=>expect(screen.queryByText('No coach can see anything of yours right now.')).toBeNull());
 fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Sharing details unavailable. Check your sign-in and try again.');
 expect(screen.queryByText(/Never shared with any coach/)).toBeNull();
});

const keptPlan=()=>{
 const manifest=createAdaptivePrescription({id:'kept-plan',version:1,start:'2026-12-28',age:31,days:['mon','thu'],minutes:45,priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{}});
 const plan={ref:'kept-plan-v1',title:'Personalised coaching programme',version:1,effective:manifest.effective,priority:manifest.profile.priority,days:manifest.profile.days,minutes:45,manifest,manifestSha256:createHash('sha256').update(JSON.stringify(manifest)).digest('hex')};
 const meta={id:'kept-1',relationship:'scope-0',title:plan.title,ref:plan.ref,version:1,priority:'balanced',days:plan.days,minutes:45,sessionCount:24,effective:'2026-12-28',lastPlannedDate:'2027-03-18',remainingVisits:24,acceptedAt:Date.parse('2026-12-20T12:00:00Z'),endedAt:Date.parse('2026-12-27T12:00:00Z'),reason:'coach-account-deleted',sourceCommit:'a'.repeat(40),manifestDigest:plan.manifestSha256,continuedFrom:null,continuedAt:null,ownership:'athlete',coachAccess:'none'};
 return {plan,meta};
};

it('lists a kept programme as the athlete’s private record, opens the exact plan, and continues only by an explicit dated choice',async()=>{
 const {plan,meta}=keptPlan(),onApply=vi.fn().mockResolvedValue(undefined);
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[meta]}).mockResolvedValueOnce({plans:[{...meta,continuedFrom:'2026-12-31'}]}),coachRetainedPlan:vi.fn().mockResolvedValue({...meta,plan}),
  coachRetainedContinue:vi.fn().mockResolvedValue({...meta,continued:true,replayed:false,from:'2026-12-31',remainingVisits:23,plan})};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply}/>);
 expect(controller.coachRetainedMine).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 expect(await screen.findByText('Personalised coaching programme')).toBeTruthy();
 expect(screen.getByText(/balanced · 24 visits · 2026-12-28 to 2027-03-18 · 24 still to come/)).toBeTruthy();
 expect(screen.getByText(/The coach closed their account on .* · Coach access: none/)).toBeTruthy();

 fireEvent.click(screen.getByRole('button',{name:'VIEW PLAN'}));
 expect(await screen.findByText('Preview assigned workouts')).toBeTruthy();
 expect(controller.coachRetainedPlan).toHaveBeenCalledWith('kept-1');
 fireEvent.click(screen.getByRole('button',{name:'HIDE PLAN'}));
 expect(screen.queryByText('Preview assigned workouts')).toBeNull();

 // No date and no tick: the choice cannot be made.
 const go=screen.getByRole('button',{name:'CONTINUE ON MY OWN'});
 expect(go).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Continue on my own from'),{target:{value:'2026-12-31'}});
 expect(go).toBeDisabled();
 fireEvent.click(screen.getByLabelText(/I choose to follow this programme on my own/));
 expect(go).not.toBeDisabled();
 fireEvent.click(go);
 expect(await screen.findByText(/You chose to continue on your own from 2026-12-31\. No coach is supervising this programme\./)).toBeTruthy();
 expect(controller.coachRetainedContinue).toHaveBeenCalledWith({id:'kept-1',from:'2026-12-31',confirmed:true});
 expect(onApply).toHaveBeenCalledTimes(1);
 expect(onApply).toHaveBeenCalledWith(expect.objectContaining({retainedId:'kept-1',from:'2026-12-31',manifestDigest:plan.manifestSha256}));
 expect(onApply.mock.calls[0][0].plan).toEqual(plan);
 expect(screen.getByText('You chose to continue this on your own from 2026-12-31.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'CONTINUE ON MY OWN'})).toBeNull();
});

it('does not offer continuing when the app cannot apply it, and deletes a kept copy only after confirmation',async()=>{
 const {meta}=keptPlan();
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[meta]}).mockResolvedValueOnce({plans:[]}),coachRetainedPlan:vi.fn().mockRejectedValue(Object.assign(Error('adult'),{status:403})),coachRetainedContinue:vi.fn(),coachRetainedDelete:vi.fn().mockResolvedValue({deleted:true})};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28"/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 expect(await screen.findByText('Personalised coaching programme')).toBeTruthy();
 expect(screen.getByText('Continuing a kept programme on your own is not switched on in this build.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'CONTINUE ON MY OWN'})).toBeNull();

 // A lapsed adult confirmation blocks opening the programme itself.
 fireEvent.click(screen.getByRole('button',{name:'VIEW PLAN'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Confirm your adult age in your account before opening a programme.');

 fireEvent.click(screen.getByRole('button',{name:'DELETE MY COPY…'}));
 expect(screen.getByText(/Permanently delete your kept copy of Personalised coaching programme\? This cannot be undone\./)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CANCEL'}));
 expect(controller.coachRetainedDelete).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'DELETE MY COPY…'}));
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM DELETE'}));
 expect(await screen.findByText('Your kept copy was deleted.')).toBeTruthy();
 expect(controller.coachRetainedDelete).toHaveBeenCalledWith({id:'kept-1',confirmed:true});
 expect(screen.getByText(/No kept programmes\./)).toBeTruthy();
 expect(controller.coachRetainedContinue).not.toHaveBeenCalled();
});

it('keeps both panels shut while the Coach Mode screen is still loading or saving',()=>{
 const controller={coachSharingMine:vi.fn(),coachRetainedMine:vi.fn()};
 const {rerender}=render(<><CoachSharingPanel controller={controller} parentBusy/><CoachRetainedPanel controller={controller} today="2026-12-28" parentBusy/></>);
 expect(screen.getByRole('button',{name:'SEE WHAT I SHARE'})).toBeDisabled();
 expect(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 expect(controller.coachSharingMine).not.toHaveBeenCalled();expect(controller.coachRetainedMine).not.toHaveBeenCalled();
 rerender(<><CoachSharingPanel controller={controller} parentBusy={false}/><CoachRetainedPanel controller={controller} today="2026-12-28" parentBusy={false}/></>);
 expect(screen.getByRole('button',{name:'SEE WHAT I SHARE'})).toBeEnabled();
 expect(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'})).toBeEnabled();
});
