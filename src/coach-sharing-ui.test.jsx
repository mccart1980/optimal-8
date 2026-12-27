import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor,within,act} from '@testing-library/react';
import {createHash} from 'node:crypto';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {CoachSharingPanel,CoachRetainedPanel} from './coach-sharing-ui.jsx';
afterEach(cleanup);

const sharing=(o={})=>({
 active:[{team:'team-1',name:'Share Team',relationship:'scope-1',since:Date.parse('2026-12-20T12:00:00Z'),coachCanSee:{rosterEntry:true,programmes:{pending:0,accepted:1},completions:{done:1,notDone:2},results:[{session:'s1',date:'2026-12-28',detail:'set-counts',sharedAt:1}],nutrition:{active:false}}}],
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
 // A workout reported as not done is never shown as done.
 expect(screen.getByText('Workout reports shared: 1 done, 2 reported not done.')).toBeTruthy();
 expect(screen.queryByText(/marked done/)).toBeNull();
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
 expect(await screen.findByText(/Withdrawn: 1 shared result and 0 workout reports\. You are still on the team\./)).toBeTruthy();
 expect(controller.coachSharingWithdraw).toHaveBeenCalledTimes(1);
 expect(controller.coachSharingWithdraw).toHaveBeenCalledWith({team:'team-1',scopes:['results'],confirmed:true});
 expect(screen.getByText(/Workout results shared: 0\./)).toBeTruthy();
 expect(screen.queryByRole('button',{name:'WITHDRAW SHARED RESULTS…'})).toBeNull();
 expect(screen.getByRole('button',{name:'WITHDRAW WORKOUT REPORTS…'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'WITHDRAW WORKOUT REPORTS…'}));
 expect(screen.getByText(/Withdraw your shared workout reports \(done and not done\) from Share Team\?/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CANCEL'}));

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
 const meta={id:'kept-1',relationship:'scope-0',title:plan.title,ref:plan.ref,version:1,priority:'balanced',days:plan.days,minutes:45,sessionCount:24,effective:'2026-12-28',applicableFrom:'2026-12-28',integrity:'verified',lastPlannedDate:'2027-03-18',remainingVisits:24,acceptedAt:Date.parse('2026-12-20T12:00:00Z'),endedAt:Date.parse('2026-12-27T12:00:00Z'),reason:'coach-account-deleted',sourceCommit:'a'.repeat(40),manifestDigest:plan.manifestSha256,continuedFrom:null,continuedAt:null,ownership:'athlete',coachAccess:'none'};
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
 expect(await screen.findByText('Your kept programme')).toBeTruthy();
 expect(controller.coachRetainedPlan).toHaveBeenCalledWith('kept-1');
 fireEvent.click(screen.getByRole('button',{name:'HIDE PLAN'}));
 expect(screen.queryByText('Your kept programme')).toBeNull();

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
 expect(screen.getByText('This programme is on this phone.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'CONTINUE ON MY OWN'})).toBeNull();
 expect(screen.queryByRole('button',{name:'PUT IT ON THIS PHONE'})).toBeNull();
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

it('shows a damaged kept copy as damaged, offers only deletion for it, and leaves the other programmes usable',async()=>{
 const {meta}=keptPlan(),bad={id:'kept-bad',relationship:'scope-9',effective:'2026-11-02',acceptedAt:Date.parse('2026-11-01T12:00:00Z'),endedAt:Date.parse('2026-12-01T12:00:00Z'),reason:'coach-removed',integrity:'failed',ownership:'athlete',coachAccess:'none'};
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[bad,meta]}).mockResolvedValueOnce({plans:[meta]}),coachRetainedPlan:vi.fn(),coachRetainedDelete:vi.fn().mockResolvedValue({deleted:true})};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 const damaged=within(await screen.findByRole('article',{name:'Kept programme that cannot be read'}));
 expect(damaged.getByText(/This copy failed its integrity check, so it is not shown and cannot be used\. Your other kept programmes are not affected\./)).toBeTruthy();
 expect(damaged.getByText(/The coach removed you from the team on .* · Coach access: none/)).toBeTruthy();
 expect(damaged.queryByRole('button',{name:'VIEW PLAN'})).toBeNull();expect(damaged.queryByRole('button',{name:'CONTINUE ON MY OWN'})).toBeNull();expect(damaged.queryByLabelText('Continue on my own from')).toBeNull();
 const good=within(screen.getByRole('article',{name:'Kept programme kept-plan-v1'}));
 expect(good.getByText('Personalised coaching programme')).toBeTruthy();expect(good.getByRole('button',{name:'VIEW PLAN'})).toBeEnabled();
 fireEvent.click(damaged.getByRole('button',{name:'DELETE MY COPY…'}));
 expect(screen.getByText(/Permanently delete your kept copy of this programme\?/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM DELETE'}));
 expect(await screen.findByText('Your kept copy was deleted.')).toBeTruthy();
 expect(controller.coachRetainedDelete).toHaveBeenCalledWith({id:'kept-bad',confirmed:true});
 expect(screen.queryByRole('article',{name:'Kept programme that cannot be read'})).toBeNull();
});

it('refuses an overlapping or too-early date in the service’s own plain words and changes nothing',async()=>{
 const {meta}=keptPlan(),revised={...meta,amendment:{from:'2027-01-04',reason:'visit-workload'},effective:'2027-01-04',applicableFrom:'2027-01-04',sessionCount:22,remainingVisits:22},onApply=vi.fn();
 const clash=Object.assign(Error('A coach programme you accepted already covers 2027-01-05 to 2027-03-18. Two programmes cannot run over the same dates, so nothing was changed.'),{status:409});
 const early=Object.assign(Error('This programme only applies from 2027-01-04. Choose that date or later'),{status:400});
 const controller={coachRetainedMine:vi.fn().mockResolvedValue({plans:[revised]}),coachRetainedContinue:vi.fn().mockRejectedValueOnce(clash).mockRejectedValueOnce(early)};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 expect(await screen.findByText('This is a revised version. It applies from 2027-01-04 only.')).toBeTruthy();
 // The date picker itself starts at the revised version's own first date.
 expect(screen.getByLabelText('Continue on my own from')).toHaveAttribute('min','2027-01-04');
 fireEvent.change(screen.getByLabelText('Continue on my own from'),{target:{value:'2027-01-04'}});fireEvent.click(screen.getByLabelText(/I choose to follow this programme on my own/));
 fireEvent.click(screen.getByRole('button',{name:'CONTINUE ON MY OWN'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('A coach programme you accepted already covers 2027-01-05 to 2027-03-18. Two programmes cannot run over the same dates, so nothing was changed.');
 expect(onApply).not.toHaveBeenCalled();
 // The choice is still there to change; a second refusal is shown the same way, with a full stop added.
 fireEvent.click(screen.getByRole('button',{name:'CONTINUE ON MY OWN'}));
 await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('This programme only applies from 2027-01-04. Choose that date or later.'));
 expect(onApply).not.toHaveBeenCalled();expect(controller.coachRetainedMine).toHaveBeenCalledTimes(1);
});

it('a choice saved by the service but not stored on the phone can be finished later with the same request, and a later coach programme is flagged',async()=>{
 const {plan,meta}=keptPlan(),chosen={...meta,continuedFrom:'2026-12-31',continuedAt:1};
 const answer={...chosen,continued:true,replayed:true,from:'2026-12-31',remainingVisits:23,plan};
 const onApply=vi.fn().mockRejectedValueOnce(Error('disk full')).mockResolvedValue(undefined);
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[meta]}).mockResolvedValue({plans:[{...chosen,continuationConflicts:[{kind:'coach-programme',from:'2027-02-02',to:'2027-03-18'}]}]}),coachRetainedContinue:vi.fn().mockResolvedValue(answer)};
 const view=render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply} appliedIds={[]}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 await screen.findByText('Personalised coaching programme');
 fireEvent.change(screen.getByLabelText('Continue on my own from'),{target:{value:'2026-12-31'}});fireEvent.click(screen.getByLabelText(/I choose to follow this programme on my own/));
 fireEvent.click(screen.getByRole('button',{name:'CONTINUE ON MY OWN'}));
 // The service saved the choice; the phone write failed. The athlete is told exactly that and is not stranded.
 expect(await screen.findByRole('alert')).toHaveTextContent('Your choice is saved, but this phone could not store the programme. Nothing is lost. Try again.');
 expect(screen.getByText('Your choice is saved, but this programme is not on this phone yet.')).toBeTruthy();
 expect(screen.getByText(/A coach programme you accepted now covers 2027-02-02 to 2027-03-18 as well\./)).toBeTruthy();
 // Closing and reopening the panel keeps the way forward.
 fireEvent.click(screen.getByRole('button',{name:'HIDE PROGRAMMES I KEEP'}));fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 fireEvent.click(await screen.findByRole('button',{name:'PUT IT ON THIS PHONE'}));
 expect(await screen.findByText('This programme is on this phone.')).toBeTruthy();
 expect(controller.coachRetainedContinue).toHaveBeenCalledTimes(2);
 expect(controller.coachRetainedContinue.mock.calls[1][0]).toEqual({id:'kept-1',from:'2026-12-31',confirmed:true});
 expect(onApply).toHaveBeenCalledTimes(2);expect(onApply.mock.calls[1][0]).toEqual(onApply.mock.calls[0][0]);
 expect(screen.queryByRole('button',{name:'PUT IT ON THIS PHONE'})).toBeNull();
 // When the app reports the programme is already on the phone, no retry is offered at all.
 view.rerender(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply} appliedIds={['kept-1']} refreshKey="again"/>);
 fireEvent.click(await screen.findByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 expect(await screen.findByText('This programme is on this phone.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'PUT IT ON THIS PHONE'})).toBeNull();expect(screen.queryByRole('button',{name:'CONTINUE ON MY OWN'})).toBeNull();
});


it('discards a delayed kept-plan response after access refresh and never exposes it when the panel reopens',async()=>{
 const {plan,meta}=keptPlan();let finish;
 const pending=new Promise(resolve=>{finish=resolve;});
 const controller={coachRetainedMine:vi.fn().mockResolvedValue({plans:[meta]}),coachRetainedPlan:vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce({...meta,plan})};
 const {rerender}=render(<CoachRetainedPanel controller={controller} refreshKey={1}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));await screen.findByText('Personalised coaching programme');
 fireEvent.click(screen.getByRole('button',{name:'VIEW PLAN'}));expect(controller.coachRetainedPlan).toHaveBeenCalledTimes(1);
 rerender(<CoachRetainedPanel controller={controller} refreshKey={2} parentBusy/>);
 expect(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'})).toBeDisabled();
 rerender(<CoachRetainedPanel controller={controller} refreshKey={2} parentBusy={false}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));await screen.findByText('Personalised coaching programme');
 await act(async()=>finish({...meta,plan}));
 expect(screen.queryByText('Your kept programme')).toBeNull();
 expect(screen.getByRole('button',{name:'VIEW PLAN'})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'VIEW PLAN'}));
 expect(await screen.findByText('Your kept programme')).toBeTruthy();
});
