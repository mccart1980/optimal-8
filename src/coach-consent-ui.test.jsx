// Cycle 4 athlete-consent and coach-progress screens, driven by clicks against
// a stand-in controller. Fictional data only.
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor,within,act} from '@testing-library/react';
import {CoachSharingPanel,CoachRetainedPanel,CoachInvitationsPanel,DeclineProposal} from './coach-sharing-ui.jsx';
import {CoachProgressPanel,weekLine,shortLine,progressFlag,RECHECK_MS} from './coach-progress-ui.jsx';
import {createAccountAPI} from './account-api.js';
afterEach(cleanup);

const noon=day=>Date.parse(day+'T12:00:00Z');
const sharing=(o={},see={})=>({
 active:[{team:'team-1',name:'Share Team',relationship:'scope-1',since:noon('2026-12-20'),switches:{reports:'ask',results:'ask'},...o,
  coachCanSee:{rosterEntry:true,programmes:{pending:0,accepted:1},completions:{done:1,notDone:1},reports:[{assignment:'a1',session:'s1',day:'2026-12-28',completed:true},{assignment:'a1',session:'s2',day:'2026-12-31',completed:false}],results:[],nutrition:{active:false},...see}}],
 ended:[],pendingInvitations:0,neverShared:['individual sets'],adultConfirmed:true});

it('withdraws one shared report at a time, only after a confirmation, and leaves the others shared',async()=>{
 const after=sharing({},{completions:{done:1,notDone:0},reports:[{assignment:'a1',session:'s1',day:'2026-12-28',completed:true}]});
 const controller={coachSharingMine:vi.fn().mockResolvedValueOnce(sharing()).mockResolvedValue(after),coachSharingWithdraw:vi.fn(),coachSharingWithdrawReport:vi.fn().mockResolvedValue({withdrawn:true})};
 render(<CoachSharingPanel controller={controller}/>);
 fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
 expect(await screen.findByText('2026-12-28: reported done')).toBeTruthy();
 expect(screen.getByText('2026-12-31: reported not done')).toBeTruthy();
 // Cancelling changes nothing.
 fireEvent.click(screen.getByRole('button',{name:'Withdraw report for 2026-12-31'}));
 expect(screen.getByText('Withdraw your report for 2026-12-31 (not done) from Share Team? Your other reports stay shared.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CANCEL'}));
 expect(controller.coachSharingWithdrawReport).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Withdraw report for 2026-12-31'}));
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM WITHDRAW'}));
 expect(await screen.findByText('That report is no longer shared. You are still on the team.')).toBeTruthy();
 expect(controller.coachSharingWithdrawReport).toHaveBeenCalledTimes(1);
 expect(controller.coachSharingWithdrawReport).toHaveBeenCalledWith({report:{team:'team-1',assignment:'a1',session:'s2',day:'2026-12-31'},confirmed:true});
 expect(controller.coachSharingWithdraw).not.toHaveBeenCalled();
 expect(screen.getByText('2026-12-28: reported done')).toBeTruthy();
 expect(screen.queryByText('2026-12-31: reported not done')).toBeNull();
});

it('lets the athlete switch one kind of sharing off for one coach and back to being asked, each by a confirmed choice',async()=>{
 const off=sharing({switches:{reports:'never',results:'ask'}},{completions:{done:0,notDone:0},reports:[]});
 const controller={coachSharingMine:vi.fn().mockResolvedValueOnce(sharing()).mockResolvedValueOnce(off).mockResolvedValue(sharing({},{completions:{done:0,notDone:0},reports:[]})),coachSharingWithdraw:vi.fn(),
  coachSharingSwitch:vi.fn().mockResolvedValueOnce({changed:true,kind:'reports',setting:'never',removed:2}).mockResolvedValue({changed:true,kind:'reports',setting:'ask',removed:0})};
 render(<CoachSharingPanel controller={controller}/>);
 fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
 // The default is to be asked each time. Nothing is ever shared automatically.
 expect(await screen.findByText('Asked each time: workout reports. Nothing is sent unless you choose it for a workout.')).toBeTruthy();
 expect(screen.getByText('Asked each time: workout results. Nothing is sent unless you choose it for a workout.')).toBeTruthy();
 expect(screen.queryByText(/always share/i)).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'NEVER SHARE WORKOUT REPORTS…'}));
 expect(screen.getByText(/Never share workout reports with Share Team\? Anything of that kind already shared will be removed\./)).toBeTruthy();
 expect(controller.coachSharingSwitch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM'}));
 expect(await screen.findByText('Your workout reports are now never shared with this coach. 2 shared reports removed.')).toBeTruthy();
 expect(controller.coachSharingSwitch).toHaveBeenCalledWith({team:'team-1',kind:'reports',setting:'never',confirmed:true});
 expect(screen.getByText('Never shared with this coach: workout reports. The coach sees “not shared”.')).toBeTruthy();
 // The other kind is untouched.
 expect(screen.getByText('Asked each time: workout results. Nothing is sent unless you choose it for a workout.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'ASK ME AGAIN ABOUT WORKOUT REPORTS'}));
 expect(screen.getByText(/Let the app ask you again about sharing workout reports with Share Team\? Nothing is shared until you choose it for a workout\./)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM'}));
 expect(await screen.findByText('You will be asked each time before any workout reports are shared with this coach.')).toBeTruthy();
 expect(controller.coachSharingSwitch).toHaveBeenLastCalledWith({team:'team-1',kind:'reports',setting:'ask',confirmed:true});
});

it('reads an older sharing answer that has no switches or report list without failing',async()=>{
 const old=sharing();delete old.active[0].switches;delete old.active[0].coachCanSee.reports;
 const controller={coachSharingMine:vi.fn().mockResolvedValue(old),coachSharingWithdraw:vi.fn(),coachSharingSwitch:vi.fn(),coachSharingWithdrawReport:vi.fn()};
 render(<CoachSharingPanel controller={controller}/>);
 fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
 expect(await screen.findByText('Workout reports shared: 1 done, 1 reported not done.')).toBeTruthy();
 expect(screen.getByText('Asked each time: workout reports. Nothing is sent unless you choose it for a workout.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:/Withdraw report for/})).toBeNull();
});

it('shows waiting invitations only when opened, and declines, blocks and unblocks only after a confirmation',async()=>{
 const invitation={team:'team-9',name:'Pushy Team',expires:noon('2027-01-07'),joiningShares:['your place on the roster','programmes the coach proposes to you'],askedEachTime:['workout reports','workout results'],separateChoice:['food targets']};
 const controller={coachInvitationsMine:vi.fn().mockResolvedValueOnce({invitations:[invitation],blocked:[]}).mockResolvedValueOnce({invitations:[],blocked:[{team:'team-9',name:'Pushy Team',since:noon('2026-12-31')}]}).mockResolvedValue({invitations:[],blocked:[]}),
  coachInvitationDecline:vi.fn().mockResolvedValue({declined:true,blocked:true}),coachInvitationUnblock:vi.fn().mockResolvedValue({unblocked:true})};
 render(<CoachInvitationsPanel controller={controller}/>);
 expect(controller.coachInvitationsMine).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'SHOW INVITATIONS'}));
 const card=within(await screen.findByRole('article',{name:'Invitation from Pushy Team'}));
 expect(card.getByText('Joining shares: your place on the roster, programmes the coach proposes to you.')).toBeTruthy();
 expect(card.getByText('Asked each time, never automatic: workout reports, workout results. Your separate choice: food targets.')).toBeTruthy();
 // Cancel first: nothing is sent.
 fireEvent.click(card.getByRole('button',{name:'DECLINE'}));
 expect(screen.getByText('Decline the invitation from Pushy Team? The coach can invite you again later.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CANCEL'}));
 expect(controller.coachInvitationDecline).not.toHaveBeenCalled();
 fireEvent.click(card.getByRole('button',{name:'DECLINE AND BLOCK THIS TEAM…'}));
 expect(screen.getByText('Decline the invitation from Pushy Team and stop this team inviting you again? The coach is not told you blocked them.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM DECLINE AND BLOCK'}));
 expect(await screen.findByText('Invitation declined and the team blocked. Nothing was shared.')).toBeTruthy();
 expect(controller.coachInvitationDecline).toHaveBeenCalledWith({team:'team-9',block:true,confirmed:true});
 expect(screen.getByText('No invitations waiting.')).toBeTruthy();
 expect(screen.getByText(/Blocked since .*: Pushy Team\. Its invitations do not reach you\./)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'UNBLOCK PUSHY TEAM'}));
 expect(screen.getByText('Let Pushy Team invite you again? You still choose whether to accept.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM UNBLOCK'}));
 expect(await screen.findByText('Unblocked. That team can invite you again.')).toBeTruthy();
 expect(controller.coachInvitationUnblock).toHaveBeenCalledWith({team:'team-9',confirmed:true});
 expect(screen.queryByText(/Blocked since/)).toBeNull();
});

it('an invitations answer that arrives after the screen refreshed is dropped',async()=>{
 let release;const slow=new Promise(resolve=>{release=resolve;});
 const controller={coachInvitationsMine:vi.fn().mockReturnValueOnce(slow)};
 const view=render(<CoachInvitationsPanel controller={controller} refreshKey={1}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW INVITATIONS'}));
 view.rerender(<CoachInvitationsPanel controller={controller} refreshKey={2}/>);
 release({invitations:[{team:'t',name:'Late Team',expires:1,joiningShares:[],askedEachTime:[],separateChoice:[]}],blocked:[]});
 await waitFor(()=>expect(screen.getByRole('button',{name:'SHOW INVITATIONS'})).toBeTruthy());
 expect(screen.queryByText('Late Team')).toBeNull();
});

it('declining a proposed programme takes two taps and can be cancelled',()=>{
 const onDecline=vi.fn();
 render(<DeclineProposal assignment={{id:'as-1',plan:{title:'Six-week strength block'}}} busy={false} onDecline={onDecline}/>);
 fireEvent.click(screen.getByRole('button',{name:'DECLINE THIS PROPOSAL…'}));
 expect(screen.getByText('Decline Six-week strength block? It is removed from your list and the coach can see that you declined. You stay on the team.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CANCEL'}));
 expect(onDecline).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'DECLINE THIS PROPOSAL…'}));
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM DECLINE'}));
 expect(onDecline).toHaveBeenCalledTimes(1);expect(onDecline).toHaveBeenCalledWith('as-1');
});

const kept=(o={})=>({id:'kept-1',relationship:'scope-0',title:'Personalised coaching programme',ref:'kept-plan-v1',version:1,priority:'balanced',days:['mon','thu'],minutes:45,sessionCount:24,effective:'2026-12-28',applicableFrom:'2026-12-28',integrity:'verified',lastPlannedDate:'2027-03-18',remainingVisits:24,acceptedAt:noon('2026-12-20'),endedAt:noon('2026-12-27'),reason:'athlete-left',sourceCommit:'a'.repeat(40),manifestDigest:'d'.repeat(64),continuedFrom:null,continuedUntil:null,continuedAt:null,ownership:'athlete',coachAccess:'none',...o});
const answer=(from,until=null)=>({...kept({continuedFrom:from,continuedUntil:until}),continued:true,replayed:false,from,until,remainingVisits:5,plan:{ref:'kept-plan-v1'}});
const choose=async from=>{
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 await screen.findByText('Personalised coaching programme');
 fireEvent.change(screen.getByLabelText('Continue on my own from'),{target:{value:from}});
 fireEvent.click(screen.getByLabelText(/I choose to follow this programme on my own/));
 // The refusal or the answer settles straight away; let React finish with it before the test looks.
 await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'CONTINUE ON MY OWN'}));});
};

it('when the dates clash with a coach programme, offers to continue only up to the last free workout, and records exactly that',async()=>{
 const clash=Object.assign(Error('These dates overlap a coach programme you accepted'),{status:409,conflicts:[{kind:'coach-programme',from:'2027-01-18',to:'2027-03-18'}],freeUntil:'2027-01-14'});
 const onApply=vi.fn().mockResolvedValue(undefined);
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[kept()]}).mockResolvedValue({plans:[kept({continuedFrom:'2026-12-31',continuedUntil:'2027-01-14',continuedAt:1})]}),
  coachRetainedContinue:vi.fn().mockRejectedValueOnce(clash).mockResolvedValue(answer('2026-12-31','2027-01-14'))};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply} appliedIds={[]}/>);
 await choose('2026-12-31');
 expect(await screen.findByRole('alert')).toHaveTextContent('These dates overlap a coach programme you accepted.');
 expect(onApply).not.toHaveBeenCalled();
 expect(screen.getByText('You can still follow it up to 2027-01-14, the last workout before the other programme starts.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CONTINUE ONLY UNTIL 2027-01-14'}));
 expect(await screen.findByText('You chose to continue on your own from 2026-12-31 until 2027-01-14. No coach is supervising this programme.')).toBeTruthy();
 expect(controller.coachRetainedContinue).toHaveBeenLastCalledWith({id:'kept-1',from:'2026-12-31',until:'2027-01-14',confirmed:true});
 expect(onApply).toHaveBeenCalledTimes(1);
 expect(onApply).toHaveBeenCalledWith(expect.objectContaining({retainedId:'kept-1',from:'2026-12-31',until:'2027-01-14'}));
 expect(screen.getByText('You chose to continue this on your own from 2026-12-31 until 2027-01-14.')).toBeTruthy();
});

it('a clash with no free workout offers no shortened choice',async()=>{
 const clash=Object.assign(Error('These dates overlap a coach programme you accepted'),{status:409,conflicts:[{kind:'coach-programme',from:'2026-12-28',to:'2027-03-18'}],freeUntil:null});
 const onApply=vi.fn(),controller={coachRetainedMine:vi.fn().mockResolvedValue({plans:[kept()]}),coachRetainedContinue:vi.fn().mockRejectedValue(clash)};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply}/>);
 await choose('2026-12-31');
 expect(await screen.findByRole('alert')).toHaveTextContent('These dates overlap a coach programme you accepted.');
 expect(screen.queryByRole('button',{name:/CONTINUE ONLY UNTIL/})).toBeNull();expect(onApply).not.toHaveBeenCalled();
});

it('an answer to “continue” that arrives after the screen refreshed is not put on the phone; the retry button finishes it',async()=>{
 let release;const slow=new Promise(resolve=>{release=resolve;});
 const onApply=vi.fn().mockResolvedValue(undefined);
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[kept()]}).mockResolvedValue({plans:[kept({continuedFrom:'2026-12-31',continuedAt:1})]}),
  coachRetainedContinue:vi.fn().mockReturnValueOnce(slow).mockResolvedValue({...answer('2026-12-31'),replayed:true})};
 const view=render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply} appliedIds={[]} refreshKey={1}/>);
 await choose('2026-12-31');
 // The Coach Mode screen refreshes while the request is in flight.
 view.rerender(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply} appliedIds={[]} refreshKey={2}/>);
 release(answer('2026-12-31'));
 await waitFor(()=>expect(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'})).toBeTruthy());
 await Promise.resolve();await Promise.resolve();
 expect(onApply).not.toHaveBeenCalled();
 expect(screen.queryByText(/You chose to continue on your own/)).toBeNull();
 // The choice is recorded by the service, so the way forward is the ordinary retry.
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 fireEvent.click(await screen.findByRole('button',{name:'PUT IT ON THIS PHONE'}));
 await waitFor(()=>expect(onApply).toHaveBeenCalledTimes(1));
 expect(controller.coachRetainedContinue).toHaveBeenLastCalledWith({id:'kept-1',from:'2026-12-31',confirmed:true});
});

it('moves the start of a continuation that has not begun, keeping its end date',async()=>{
 const onApply=vi.fn().mockResolvedValue(undefined);
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[kept({continuedFrom:'2027-01-04',continuedUntil:'2027-02-01',continuedAt:1})]}).mockResolvedValue({plans:[kept({continuedFrom:'2027-01-11',continuedUntil:'2027-02-01',continuedAt:1})]}),
  coachRetainedContinue:vi.fn(),coachRetainedReschedule:vi.fn().mockResolvedValue(answer('2027-01-11','2027-02-01')),coachRetainedCancel:vi.fn()};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={onApply} onStop={vi.fn()} appliedIds={['kept-1']}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 const go=await screen.findByRole('button',{name:'MOVE THE START'});
 expect(go).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Move the start to'),{target:{value:'2027-01-04'}});
 expect(go).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Move the start to'),{target:{value:'2027-01-11'}});
 fireEvent.click(go);
 expect(await screen.findByText('You chose to continue this on your own from 2027-01-11 until 2027-02-01.')).toBeTruthy();
 expect(controller.coachRetainedReschedule).toHaveBeenCalledWith({id:'kept-1',from:'2027-01-11',until:'2027-02-01',confirmed:true});
 expect(controller.coachRetainedContinue).not.toHaveBeenCalled();
 expect(onApply).toHaveBeenCalledWith(expect.objectContaining({retainedId:'kept-1',from:'2027-01-11',until:'2027-02-01'}));
});

it('offers no move once the continuation has started, and no stop unless the app can tell what is on the phone',async()=>{
 const controller={coachRetainedMine:vi.fn().mockResolvedValue({plans:[kept({continuedFrom:'2026-12-21',continuedAt:1})]}),coachRetainedContinue:vi.fn(),coachRetainedReschedule:vi.fn(),coachRetainedCancel:vi.fn()};
 const view=render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={vi.fn()} onStop={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 await screen.findByText('Personalised coaching programme');
 expect(screen.queryByRole('button',{name:'MOVE THE START'})).toBeNull();
 expect(screen.queryByRole('button',{name:'STOP FOLLOWING THIS PROGRAMME…'})).toBeNull();
 view.rerender(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={vi.fn()} onStop={vi.fn()} appliedIds={['kept-1']} refreshKey="known"/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 expect(await screen.findByRole('button',{name:'STOP FOLLOWING THIS PROGRAMME…'})).toBeTruthy();
 expect(screen.queryByRole('button',{name:'MOVE THE START'})).toBeNull();
});

it('stops a started continuation from tomorrow after a confirmation, keeps the record, and can finish on the phone later if the phone step failed',async()=>{
 const stopped={cancelled:true,started:true,replayed:false,continuedFrom:'2026-12-21',continuedUntil:'2026-12-28'};
 const onStop=vi.fn().mockRejectedValueOnce(Error('disk full')).mockResolvedValue(undefined);
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[kept({continuedFrom:'2026-12-21',continuedAt:1})]}).mockResolvedValue({plans:[kept({continuedFrom:'2026-12-21',continuedUntil:'2026-12-28',continuedAt:1})]}),
  coachRetainedContinue:vi.fn(),coachRetainedCancel:vi.fn().mockResolvedValueOnce(stopped).mockResolvedValue({...stopped,replayed:true})};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={vi.fn()} onStop={onStop} appliedIds={['kept-1']}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 fireEvent.click(await screen.findByRole('button',{name:'STOP FOLLOWING THIS PROGRAMME…'}));
 expect(screen.getByText('Stop following Personalised coaching programme from tomorrow? Training you have already done keeps its record.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CANCEL'}));
 expect(controller.coachRetainedCancel).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'STOP FOLLOWING THIS PROGRAMME…'}));
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM STOP'}));
 // The service recorded the stop; the phone step failed. The athlete is told exactly that.
 expect(await screen.findByRole('alert')).toHaveTextContent('It has stopped, but this phone could not update its calendar. Nothing is lost. Try again.');
 expect(controller.coachRetainedCancel).toHaveBeenCalledWith({id:'kept-1',confirmed:true});
 fireEvent.click(screen.getByRole('button',{name:'IT ENDS TODAY: UPDATE THIS PHONE…'}));
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM STOP'}));
 expect(await screen.findByText('Stopped. Your record of training up to 2026-12-28 is kept.')).toBeTruthy();
 expect(controller.coachRetainedCancel).toHaveBeenCalledTimes(2);
 expect(onStop).toHaveBeenCalledTimes(2);
 expect(onStop).toHaveBeenLastCalledWith({retainedId:'kept-1',continuedFrom:'2026-12-21',continuedUntil:'2026-12-28'});
});

it('undoes a continuation that has not started, and if the phone still holds it afterwards offers to remove it without a second service request',async()=>{
 const undone={cancelled:true,started:false,replayed:false,continuedFrom:null,continuedUntil:null};
 const onStop=vi.fn().mockRejectedValueOnce(Error('disk full')).mockResolvedValue(undefined);
 const controller={coachRetainedMine:vi.fn().mockResolvedValueOnce({plans:[kept({continuedFrom:'2027-01-04',continuedAt:1})]}).mockResolvedValue({plans:[kept()]}),coachRetainedContinue:vi.fn(),coachRetainedCancel:vi.fn().mockResolvedValue(undone)};
 render(<CoachRetainedPanel controller={controller} today="2026-12-28" onApply={vi.fn()} onStop={onStop} appliedIds={['kept-1']}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
 fireEvent.click(await screen.findByRole('button',{name:'UNDO THIS CHOICE…'}));
 expect(screen.getByText('Undo your choice to continue Personalised coaching programme? It has not started, so nothing is lost.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM STOP'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('It has stopped, but this phone could not update its calendar. Nothing is lost. Try again.');
 expect(screen.getByText('You stopped this programme, but it is still on this phone.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'REMOVE IT FROM THIS PHONE…'}));
 expect(screen.getByText('Remove Personalised coaching programme from this phone’s calendar? Your workout records are not erased.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM STOP'}));
 expect(await screen.findByText('Stopped. This programme is no longer on your calendar.')).toBeTruthy();
 expect(controller.coachRetainedCancel).toHaveBeenCalledTimes(1);
 expect(onStop).toHaveBeenLastCalledWith({retainedId:'kept-1',continuedFrom:null,continuedUntil:null});
 // It is off the phone now, so the leftover warning goes and the ordinary choice is offered again.
 expect(screen.queryByText('You stopped this programme, but it is still on this phone.')).toBeNull();
 expect(screen.getByLabelText('Continue on my own from')).toBeTruthy();
});

const week=(start,planned,reports,results)=>({week:start,planned,reports,results});
const progress=()=>({weeks:['2026-12-07','2026-12-14','2026-12-21','2026-12-28'],today:'2026-12-31',members:[
 {athlete:'aaaaaaaa-1111',alias:'Fictional A',sharing:{reports:'ask',results:'ask'},pending:0,flags:[],weeks:[week('2026-12-07',2,{done:2,notDone:0},1),week('2026-12-14',2,{done:2,notDone:0},0),week('2026-12-21',2,{done:1,notDone:0},0),week('2026-12-28',1,{done:1,notDone:0},1)]},
 {athlete:'bbbbbbbb-2222',sharing:{reports:'ask',results:'ask'},pending:0,flags:['no-reports-two-weeks'],weeks:[week('2026-12-07',2,{done:1,notDone:0},0),week('2026-12-14',2,{done:0,notDone:0},0),week('2026-12-21',2,{done:0,notDone:0},0),week('2026-12-28',1,{done:0,notDone:0},0)]},
 {athlete:'cccccccc-3333',alias:'Fictional C',sharing:{reports:'never',results:'ask'},pending:1,flags:['waiting-for-athlete','reports-not-shared'],weeks:[week('2026-12-07',0,null,0),week('2026-12-14',0,null,0),week('2026-12-21',2,null,0),week('2026-12-28',1,null,0)]},
 {athlete:'dddddddd-4444',alias:'Fictional D',sharing:{reports:'ask',results:'never'},pending:0,flags:['reported-not-done-twice'],weeks:[week('2026-12-07',2,{done:2,notDone:0},null),week('2026-12-14',2,{done:2,notDone:0},null),week('2026-12-21',2,{done:1,notDone:1},null),week('2026-12-28',1,{done:0,notDone:1},null)]}]});

it('shows the coach four weeks for every athlete side by side, in plain words, without ever calling a silent workout missed',async()=>{
 const controller={coachRosterProgress:vi.fn().mockResolvedValue(progress())};
 render(<CoachProgressPanel controller={controller} team="team-1"/>);
 expect(controller.coachRosterProgress).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
 const a=within(await screen.findByRole('article',{name:'Progress for Fictional A'}));
 expect(controller.coachRosterProgress).toHaveBeenCalledWith({team:'team-1'});
 // Two of the four have something to look at. An athlete who has only chosen not to share reports is not counted.
 expect(screen.getByText('4 athletes · 2 with something to look at. “No reports” means nothing was shared, not that training was missed.')).toBeTruthy();
 expect(a.getByText('Week of 7 Dec: 2 planned workouts · 2 done, 0 not done · 1 result shared')).toBeTruthy();
 expect(a.getByText('Week of 28 Dec (so far): 1 planned workout · 1 done, 0 not done · 1 result shared')).toBeTruthy();
 // No alias: a short neutral label, never an account detail.
 const b=within(screen.getByRole('article',{name:'Progress for Athlete bbbbbbbb'}));
 expect(b.getByText('Week of 14 Dec: 2 planned workouts · no reports · 0 results shared')).toBeTruthy();
 expect(b.getByText(progressFlag['no-reports-two-weeks'])).toBeTruthy();
 // An athlete who switched reports off: the coach sees “not shared”, never a zero.
 const c=within(screen.getByRole('article',{name:'Progress for Fictional C'}));
 expect(c.getByText('Week of 21 Dec: 2 planned workouts · reports not shared · 0 results shared')).toBeTruthy();
 expect(c.getByText(progressFlag['reports-not-shared'])).toBeTruthy();expect(c.getByText(progressFlag['waiting-for-athlete'])).toBeTruthy();
 expect(c.queryByText(/0 done/)).toBeNull();
 const d=within(screen.getByRole('article',{name:'Progress for Fictional D'}));
 expect(d.getByText('Week of 21 Dec: 2 planned workouts · 1 done, 1 not done · results not shared')).toBeTruthy();
 expect(d.getByText(progressFlag['reported-not-done-twice'])).toBeTruthy();
 // The only place the word appears is the line saying what silence does not mean.
 const section=screen.getByRole('region',{name:'Team progress, last four weeks'});
 expect(section.textContent.match(/missed/g)).toHaveLength(1);
 for(const text of Object.values(progressFlag))expect(text).not.toMatch(/missed|skipped|failed|lazy/i);
 expect(weekLine(week('2026-12-07',0,{done:0,notDone:0},0),false)).toBe('Week of 7 Dec: nothing planned · no reports · 0 results shared');
});

it('a progress answer for a team the coach has moved away from is dropped, and a failure says so plainly',async()=>{
 let release;const slow=new Promise(resolve=>{release=resolve;});
 const controller={coachRosterProgress:vi.fn().mockReturnValueOnce(slow).mockRejectedValue(Object.assign(Error('no'),{status:403}))};
 const view=render(<CoachProgressPanel controller={controller} team="team-1"/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
 view.rerender(<CoachProgressPanel controller={controller} team="team-2"/>);
 release(progress());
 await waitFor(()=>expect(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'})).toBeTruthy());
 expect(screen.queryByText('Fictional A')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Progress unavailable. Check your sign-in and try again.');
 expect(screen.queryByRole('article')).toBeNull();
});

it('the account client passes the clash dates of a refused continuation through, and sends an end date only when one is chosen',async()=>{
 const sent=[],reply=(status,body)=>({ok:status<400,status,json:async()=>body});
 const fetcher=vi.fn(async(url,init)=>{sent.push({path:new URL(url).pathname,body:JSON.parse(init.body)});
  return sent.length===1?reply(409,{error:'These dates overlap a coach programme you accepted',conflicts:[{kind:'coach-programme',from:'2027-01-18',to:'2027-03-18'}],freeUntil:'2027-01-14'}):reply(200,{ok:true});});
 const api=createAccountAPI({endpoint:'https://accounts.example.invalid',fetcher});
 const error=await api.coachRetainedContinue('token','kept-1','2026-12-31').catch(e=>e);
 expect(error.status).toBe(409);expect(error.conflicts).toEqual([{kind:'coach-programme',from:'2027-01-18',to:'2027-03-18'}]);expect(error.freeUntil).toBe('2027-01-14');
 expect(sent[0]).toEqual({path:'/v1/coach/retained-continue',body:{id:'kept-1',from:'2026-12-31',confirm:true}});
 await api.coachRetainedContinue('token','kept-1','2026-12-31','2027-01-14');
 expect(sent[1].body).toEqual({id:'kept-1',from:'2026-12-31',until:'2027-01-14',confirm:true});
 await api.coachRetainedReschedule('token','kept-1','2027-01-04');await api.coachRetainedCancel('token','kept-1');
 await api.coachInvitationDecline('token','team-9',true);await api.coachInvitationDecline('token','team-9');await api.coachInvitationUnblock('token','team-9');
 await api.coachAssignmentDecline('token','as-1');await api.coachSharingSwitch('token','team-1','reports','never');
 await api.coachSharingWithdrawReport('token',{team:'team-1',assignment:'a1',session:'s2',day:'2026-12-31',extra:'ignored'});await api.coachRosterProgress('token','team-1');
 expect(sent.slice(2)).toEqual([
  {path:'/v1/coach/retained-reschedule',body:{id:'kept-1',from:'2027-01-04',confirm:true}},
  {path:'/v1/coach/retained-cancel',body:{id:'kept-1',confirm:true}},
  {path:'/v1/coach/invitation-decline',body:{team:'team-9',block:true,confirm:true}},
  {path:'/v1/coach/invitation-decline',body:{team:'team-9',block:false,confirm:true}},
  {path:'/v1/coach/invitation-unblock',body:{team:'team-9',confirm:true}},
  {path:'/v1/coach/assignment-decline',body:{assignment:'as-1',confirm:true}},
  {path:'/v1/coach/sharing-switch',body:{team:'team-1',kind:'reports',setting:'never',confirm:true}},
  {path:'/v1/coach/sharing-withdraw-report',body:{team:'team-1',assignment:'a1',session:'s2',day:'2026-12-31',confirm:true}},
  {path:'/v1/coach/roster-progress',body:{team:'team-1'}}]);
 // An ordinary refusal carries no clash details.
 const plain=createAccountAPI({endpoint:'https://accounts.example.invalid',fetcher:async()=>reply(403,{error:'No'})});
 const refused=await plain.coachRosterProgress('token','team-1').catch(e=>e);
 expect(refused.status).toBe(403);expect('conflicts' in refused).toBe(false);
});

it('an open four-week view does not go on showing what an athlete has since withdrawn: it checks again by itself and says when it last checked',async()=>{
 const withdrawn=progress();withdrawn.members[0].weeks[3]=week('2026-12-28',1,{done:0,notDone:0},1);
 const controller={coachRosterProgress:vi.fn().mockResolvedValueOnce(progress()).mockResolvedValueOnce(withdrawn).mockResolvedValueOnce(withdrawn).mockRejectedValue(Object.assign(Error('no'),{status:403}))};
 const timers=vi.spyOn(globalThis,'setInterval');
 try{
  render(<CoachProgressPanel controller={controller} team="team-1"/>);
  expect(timers.mock.calls.some(call=>call[1]===RECHECK_MS)).toBe(false);
  fireEvent.click(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
  const a=()=>within(screen.getByRole('article',{name:'Progress for Fictional A'}));
  await screen.findByRole('article',{name:'Progress for Fictional A'});
  expect(await a().findByText('Week of 28 Dec (so far): 1 planned workout · 1 done, 0 not done · 1 result shared')).toBeTruthy();
  expect(screen.getByText(/^Checked at \d\d:\d\d\. This view checks again every minute while it is open\.$/)).toBeTruthy();
  // 1. The once-a-minute check, with no tap from the coach. The athlete withdrew that report on another phone.
  const tick=timers.mock.calls.find(call=>call[1]===RECHECK_MS)[0];
  await act(async()=>{tick();});
  expect(await a().findByText('Week of 28 Dec (so far): 1 planned workout · no reports · 1 result shared')).toBeTruthy();
  expect(a().queryByText(/1 done, 0 not done · 1 result shared/)).toBeNull();
  expect(controller.coachRosterProgress).toHaveBeenCalledTimes(2);
  // 2. Coming back to the app checks again too.
  await act(async()=>{document.dispatchEvent(new Event('visibilitychange'));});
  await waitFor(()=>expect(controller.coachRosterProgress).toHaveBeenCalledTimes(3));
  // 3. If a check is refused, the old figures are cleared, not left on screen.
  fireEvent.click(screen.getByRole('button',{name:'CHECK AGAIN NOW'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Progress unavailable. Check your sign-in and try again.');
  expect(screen.queryByRole('article')).toBeNull();expect(screen.queryByText(/^Checked at/)).toBeNull();
  // 4. Once the view is hidden it stops checking.
  const cleared=vi.spyOn(globalThis,'clearInterval');
  fireEvent.click(screen.getByRole('button',{name:'HIDE FOUR-WEEK PROGRESS'}));
  expect(cleared).toHaveBeenCalled();cleared.mockRestore();
 }finally{timers.mockRestore();}
});

it('a large team starts as one short row per athlete, those with something to look at first, and each row opens on a tap',async()=>{
 const big=progress(),quiet=n=>({athlete:'eeeeeee'+n+'-0000',alias:'Quiet '+n,sharing:{reports:'ask',results:'ask'},pending:0,flags:[],weeks:[week('2026-12-07',2,{done:2,notDone:0},0),week('2026-12-14',2,{done:2,notDone:0},0),week('2026-12-21',2,{done:2,notDone:0},0),week('2026-12-28',1,{done:1,notDone:0},0)]});
 big.members=[quiet(1),quiet(2),...big.members,quiet(3),quiet(4),quiet(5),quiet(6),quiet(7),quiet(8)];
 const controller={coachRosterProgress:vi.fn().mockResolvedValue(big)};
 render(<CoachProgressPanel controller={controller} team="team-1"/>);
 fireEvent.click(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
 expect(await screen.findByText('12 athletes · 2 with something to look at. “No reports” means nothing was shared, not that training was missed.')).toBeTruthy();
 expect(screen.getByText('Tap an athlete to see their four weeks.')).toBeTruthy();
 // The two athletes with something to look at are listed first; "reports not shared" alone is not a reason to look.
 const order=screen.getAllByRole('article').map(x=>x.getAttribute('aria-label'));
 expect(order.slice(0,2).sort()).toEqual(['Progress for Athlete bbbbbbbb','Progress for Fictional D']);expect(order).toHaveLength(12);
 // Collapsed: one short line each, no week lines yet.
 expect(screen.queryByText(/^Week of/)).toBeNull();
 expect(shortLine(big.members.find(m=>m.alias==='Fictional D'))).toBe('This week: 1 planned · 0 done, 1 not done · 1 thing to look at');
 expect(shortLine(big.members.find(m=>m.alias==='Fictional C'))).toBe('This week: 1 planned · reports not shared · nothing flagged');
 const d=within(screen.getByRole('article',{name:'Progress for Fictional D'})),toggle=d.getByRole('button');
 expect(toggle).toHaveAttribute('aria-expanded','false');expect(toggle).toHaveTextContent('This week: 1 planned · 0 done, 1 not done · 1 thing to look at');
 fireEvent.click(toggle);
 expect(toggle).toHaveAttribute('aria-expanded','true');
 expect(d.getByText('Week of 21 Dec: 2 planned workouts · 1 done, 1 not done · results not shared')).toBeTruthy();expect(d.getByText(progressFlag['reported-not-done-twice'])).toBeTruthy();
 // Only that athlete opened.
 expect(screen.getAllByText(/^Week of/)).toHaveLength(4);
 fireEvent.click(toggle);expect(screen.queryByText(/^Week of/)).toBeNull();
 expect(screen.getByRole('region',{name:'Team progress, last four weeks'}).textContent.match(/missed/g)).toHaveLength(1);
});
