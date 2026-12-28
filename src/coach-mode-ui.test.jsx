import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {CoachModePanel} from './coach-mode-ui.jsx';
afterEach(cleanup);
it('switches same account paths, loads roster, asks consent, and confirms revoke',async()=>{const account={id:'fictional-coach'},team={id:'team-1',name:'Fictional fight team'};const controller={coachTeams:vi.fn(async()=>({coaching:[team],athlete:[{id:'team-2',name:'My own team'}]})),coachAssignments:vi.fn(async()=>({assignments:[]})),coachPlans:vi.fn(async()=>({plans:[{ref:'Plan-A-v1',title:'Two day strength',effective:'2026-12-28'}]})),coachAssign:vi.fn(async()=>({id:'new'})),coachRoster:vi.fn(async()=>({members:[{athlete:'fighter-1',assignments:[{id:'pa',planRef:'Plan-A-v1',effective:'2026-12-28',accepted:1}],completion:[{completed:true}]}]})),coachAccept:vi.fn(async()=>({team:'team-2'})),coachRevoke:vi.fn(async()=>({revoked:true}))};render(<CoachModePanel controller={controller} account={account}/>);expect(await screen.findByText('My own team')).toBeTruthy();fireEvent.change(screen.getByLabelText('Private invitation code'),{target:{value:'synthetic'}});expect(screen.getByRole('button',{name:'ACCEPT INVITATION'})).toBeDisabled();fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'ACCEPT INVITATION'}));await waitFor(()=>expect(controller.coachAccept).toHaveBeenCalledWith({invitation:'synthetic',consent:true}));await waitFor(()=>expect(screen.getByRole('button',{name:'REFRESH ACCESS'})).not.toBeDisabled());fireEvent.click(screen.getByRole('button',{name:'COACH'}));fireEvent.click(await screen.findByRole('button',{name:team.name}));expect(await screen.findByText(/Plan-A-v1/)).toBeTruthy();expect(screen.queryByText('My own team')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'ASSIGN PROGRAMME'}));fireEvent.change(screen.getByLabelText('Programme'),{target:{value:'Plan-A-v1'}});fireEvent.click(screen.getByRole('button',{name:'PROPOSE ASSIGNMENT'}));await waitFor(()=>expect(controller.coachAssign).toHaveBeenCalledWith({team:'team-1',athlete:'fighter-1',planRef:'Plan-A-v1',effective:'2026-12-28'}));await waitFor(()=>expect(screen.getByRole('button',{name:'REFRESH ACCESS'})).not.toBeDisabled());fireEvent.click(screen.getByRole('button',{name:'REMOVE ACCESS…'}));expect(controller.coachRevoke).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'CONFIRM REMOVE ACCESS'}));await waitFor(()=>expect(controller.coachRevoke).toHaveBeenCalledWith({team:'team-1',athlete:'fighter-1'}));});

it('shares an athlete-chosen nickname only with the selected team after a deliberate save',async()=>{
 const team={id:'team-1',name:'Team One'},controller={coachTeams:vi.fn(async()=>({coaching:[],athlete:[team]})),coachAssignments:vi.fn(async()=>({assignments:[]})),coachPlans:vi.fn(async()=>({plans:[]})),coachAlias:vi.fn(async p=>{team.alias=p.alias;return {alias:p.alias};})};
 render(<CoachModePanel controller={controller} account={{id:'fictional'}}/>);
 fireEvent.click(await screen.findByRole('button',{name:'CHOOSE TEAM DISPLAY NAME'}));fireEvent.change(screen.getByLabelText('Display name for Team One'),{target:{value:'Southpaw'}});
 expect(controller.coachAlias).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'SAVE DISPLAY NAME'}));await waitFor(()=>expect(controller.coachAlias).toHaveBeenCalledWith({team:team.id,alias:'Southpaw',confirmed:true}));expect(await screen.findByText('Your team display name: Southpaw')).toBeTruthy();
});

it('offers a confirmed decline beside a waiting proposal, the invitations panel to the athlete only and the four-week view to the coach only',async()=>{
 const team={id:'team-1',name:'Fictional fight team'},waiting={id:'as-1',team:'team-2',planRef:'Plan-A-v1',effective:'2026-12-28',accepted:null,plan:null};
 const controller={coachTeams:vi.fn(async()=>({coaching:[team],athlete:[{id:'team-2',name:'My own team'}]})),coachAssignments:vi.fn().mockResolvedValueOnce({assignments:[waiting]}).mockResolvedValue({assignments:[]}),coachPlans:vi.fn(async()=>({plans:[]})),coachRoster:vi.fn(async()=>({members:[]})),
  coachAssignmentDecline:vi.fn(async()=>({declined:true})),coachInvitationsMine:vi.fn(async()=>({invitations:[],blocked:[]})),coachRosterProgress:vi.fn(async()=>({weeks:[],today:'2026-12-28',members:[]}))};
 render(<CoachModePanel controller={controller} account={{id:'fictional'}}/>);
 expect(await screen.findByText('My own team')).toBeTruthy();
 // Athlete side: invitations are offered, the coach's progress view is not.
 expect(screen.getByRole('button',{name:'SHOW INVITATIONS'})).toBeTruthy();expect(screen.queryByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'})).toBeNull();
 expect(controller.coachInvitationsMine).not.toHaveBeenCalled();
 // A proposal that is still waiting can be refused, in two taps.
 fireEvent.click(screen.getByRole('button',{name:'DECLINE THIS PROPOSAL…'}));
 expect(controller.coachAssignmentDecline).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM DECLINE'}));
 await waitFor(()=>expect(controller.coachAssignmentDecline).toHaveBeenCalledWith({assignment:'as-1',confirmed:true}));
 expect(await screen.findByText('Proposal declined. Nothing about your training changed.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'DECLINE THIS PROPOSAL…'})).toBeNull();expect(screen.getByText('No assignments.')).toBeTruthy();
 // Coach side: the four-week view appears with an open team, and the athlete's invitations do not.
 fireEvent.click(screen.getByRole('button',{name:'COACH'}));fireEvent.click(await screen.findByRole('button',{name:team.name}));
 fireEvent.click(await screen.findByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
 await waitFor(()=>expect(controller.coachRosterProgress).toHaveBeenCalledWith({team:'team-1'}));
 expect(await screen.findByText('No athletes on this team yet.')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'SHOW INVITATIONS'})).toBeNull();
});

it('drops shared roster and progress on background; only a fresh authorised response may restore them',async()=>{
 const team={id:'team-1',name:'Fictional team'},member={athlete:'athlete-1',alias:'Fictional athlete',assignments:[],completion:[]};
 let visibility='visible',allowed=true;
 const getter=vi.spyOn(document,'visibilityState','get').mockImplementation(()=>visibility);
 const controller={coachTeams:vi.fn(async()=>({coaching:allowed?[team]:[],athlete:[]})),coachAssignments:vi.fn(async()=>({assignments:[]})),coachPlans:vi.fn(async()=>({plans:[]})),coachRoster:vi.fn(async()=>({members:[member]})),coachRosterProgress:vi.fn(async()=>({weeks:[],today:'2026-12-28',members:[{athlete:member.athlete,alias:member.alias,weeks:[],flags:[]}]}))};
 try{
  render(<CoachModePanel controller={controller} account={{id:'synthetic'}} initialMode="coach"/>);
  fireEvent.click(await screen.findByRole('button',{name:team.name}));
  expect(await screen.findByText(member.alias)).toBeTruthy();
  fireEvent.click(await screen.findByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
  expect(await screen.findByRole('article',{name:'Progress for '+member.alias})).toBeTruthy();
  visibility='hidden';fireEvent(document,new Event('visibilitychange'));
  expect(screen.queryByText(member.alias)).toBeNull();expect(screen.queryByRole('article',{name:'Progress for '+member.alias})).toBeNull();
  allowed=false;visibility='visible';fireEvent(document,new Event('visibilitychange'));
  await waitFor(()=>expect(screen.getByRole('button',{name:'REFRESH ACCESS'})).not.toBeDisabled());
  expect(screen.queryByText(member.alias)).toBeNull();expect(screen.queryByRole('button',{name:team.name})).toBeNull();
  expect(controller.coachTeams).toHaveBeenCalledTimes(2);
 }finally{getter.mockRestore();}
});
