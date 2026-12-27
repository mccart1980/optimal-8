import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor,within} from '@testing-library/react';
import {CoachModePanel} from './coach-mode-ui.jsx';
afterEach(cleanup);

// Dates far in the past and far in the future keep the wording the same
// whatever day the test runs on.
it('gives the coach a plain roster overview and one status line per athlete, from roster data only',async()=>{
 const team={id:'team-1',name:'Roster wording team'};
 const members=[
  {athlete:'fighter-aaaaaaaa',alias:'Fictional A',assignments:[{id:'1',planRef:'Plan-A-v1',effective:'2020-01-06',accepted:1}],completion:[{assignment:'1',session:'s1',day:'2020-01-06',completed:true},{assignment:'1',session:'s2',day:'2020-01-09',completed:false}]},
  {athlete:'fighter-bbbbbbbb',alias:'Fictional B',assignments:[{id:'2',planRef:'Plan-B-v1',effective:'2099-01-05',accepted:null}],completion:[]},
  {athlete:'fighter-cccccccc',alias:'Fictional C',assignments:[],completion:[]},
  {athlete:'fighter-dddddddd',alias:'Fictional D',assignments:[{id:'3',planRef:'Plan-D-v1',effective:'2099-01-05',accepted:1}],completion:[]}];
 const controller={coachTeams:vi.fn(async()=>({coaching:[team],athlete:[]})),coachAssignments:vi.fn(async()=>({assignments:[]})),coachPlans:vi.fn(async()=>({plans:[]})),coachRoster:vi.fn(async()=>({members}))};
 render(<CoachModePanel controller={controller} account={{id:'fictional-coach'}}/>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'REFRESH ACCESS'})).not.toBeDisabled());
 fireEvent.click(screen.getByRole('button',{name:'COACH'}));
 fireEvent.click(await screen.findByRole('button',{name:team.name}));
 expect(await screen.findByText('4 athletes · 2 with an accepted programme · 1 waiting to accept · 1 with no programme')).toBeTruthy();
 const card=name=>within(screen.getByText(name).parentElement);
 expect(card('Fictional A').getByText('Accepted programme from 2020-01-06. Last shared report: 2020-01-09 (reported not done). 1 done, 1 reported not done in total.')).toBeTruthy();
 expect(card('Fictional B').getByText('Waiting for the athlete to accept the programme proposed for 2099-01-05.')).toBeTruthy();
 expect(card('Fictional C').getByText('No programme proposed yet.')).toBeTruthy();
 expect(card('Fictional D').getByText('Accepted programme starts 2099-01-05. No workout reports shared yet.')).toBeTruthy();
 // The existing counts stay exactly as they were.
 expect(card('Fictional A').getByText('1 assignments · 1 completed sessions shared')).toBeTruthy();
});
