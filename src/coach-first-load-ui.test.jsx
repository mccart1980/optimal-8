import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {CoachModePanel} from './coach-mode-ui.jsx';
afterEach(()=>{cleanup();delete window.navigator.onLine;});
// Invented accounts and teams only.
const account={id:'fictional-athlete'};
const answers=({teams,fail})=>{
 let release;const held=new Promise(r=>{release=r;});
 const controller={coachTeams:vi.fn(async()=>{await held;if(fail())throw Error('offline');return teams();}),coachAssignments:vi.fn(async()=>({assignments:[]})),coachPlans:vi.fn(async()=>({plans:[]}))};
 return {controller,release};
};
it('a list that has not been confirmed yet is shown as being checked, never as empty',async()=>{
 const {controller,release}=answers({teams:()=>({coaching:[],athlete:[{id:'team-2',name:'My own team'}]}),fail:()=>false});
 render(<CoachModePanel controller={controller} account={account}/>);
 // The service has not answered: the athlete has a team, and the screen must not say otherwise.
 expect(screen.getByText('Checking your teams…')).toBeTruthy();
 expect(screen.getByText('Checking your assigned programmes…')).toBeTruthy();
 expect(screen.queryByText('No connected teams.')).toBeNull();expect(screen.queryByText('No assignments.')).toBeNull();
 release();
 expect(await screen.findByText('My own team')).toBeTruthy();
 expect(screen.queryByText(/^Checking your/)).toBeNull();
 expect(screen.getByText('No assignments.')).toBeTruthy();      // confirmed empty is still said as empty
});
it('when the first check fails the lists say so instead of looking empty, offline is named, and coming back online checks again without a tap',async()=>{
 let online=false;
 Object.defineProperty(window.navigator,'onLine',{configurable:true,get:()=>online});
 const {controller,release}=answers({teams:()=>({coaching:[],athlete:[]}),fail:()=>!online});
 render(<CoachModePanel controller={controller} account={account}/>);
 release();
 expect(await screen.findByText('Could not check your teams just now. Tap REFRESH ACCESS to try again.')).toBeTruthy();
 expect(screen.getByText('Could not check your assigned programmes just now. Tap REFRESH ACCESS to try again.')).toBeTruthy();
 expect(screen.getByText('Coach service is unavailable. Your private training records are unchanged. This phone looks offline.')).toBeTruthy();
 expect(screen.queryByText('No connected teams.')).toBeNull();expect(screen.queryByText('No assignments.')).toBeNull();
 expect(controller.coachTeams).toHaveBeenCalledTimes(1);
 online=true;fireEvent(window,new Event('online'));
 await waitFor(()=>expect(controller.coachTeams).toHaveBeenCalledTimes(2));
 expect(await screen.findByText('No connected teams.')).toBeTruthy();
 expect(screen.getByText('No assignments.')).toBeTruthy();
 expect(screen.queryByText(/^Could not check your/)).toBeNull();
});
it('a coach’s own teams are shown as being checked until the first answer, in coach mode too',async()=>{
 const {controller,release}=answers({teams:()=>({coaching:[{id:'team-1',name:'Fictional Fight Team'}],athlete:[]}),fail:()=>false});
 render(<CoachModePanel controller={controller} account={{id:'fictional-coach'}} initialMode="coach"/>);
 expect(screen.getByText('Checking your teams…')).toBeTruthy();
 release();
 expect(await screen.findByRole('button',{name:'Fictional Fight Team'})).toBeTruthy();
 expect(screen.queryByText('Checking your teams…')).toBeNull();
});
