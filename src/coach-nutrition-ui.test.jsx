import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {CoachNutritionPanel} from './coach-nutrition-ui.jsx';
afterEach(cleanup);
const team={id:'t',name:'Fictional Team'},account={id:'athlete'};
it('requires separate athlete consent, accepts an explicit target and revokes only nutrition',async()=>{
 let granted=false,accepted=null;
 const target={id:'n',team:team.id,dayType:'training',effective:'2026-12-28',kcal:2400,protein:150,carbs:270,fat:80};
 const controller={coachNutritionMine:vi.fn(async()=>({teams:granted?[team]:[],targets:granted?[{...target,accepted}]:[]})),coachNutritionDay:vi.fn(async()=>({dayType:'training',target:{...target,accepted}})),coachNutritionConsent:vi.fn(async()=>{granted=true;return {granted:true};}),coachNutritionAccept:vi.fn(async()=>{accepted=1;return {id:'n'};}),coachNutritionCheckin:vi.fn(async()=>({saved:true})),coachNutritionRevoke:vi.fn(async()=>{granted=false;return {revoked:true};})};
 render(<CoachNutritionPanel controller={controller} role="athlete" account={account} teams={[team]}/>);
 fireEvent.click(screen.getByRole('button',{name:'NUTRITION PREVIEW (DEV)'}));await waitFor(()=>expect(controller.coachNutritionMine).toHaveBeenCalled());
 fireEvent.change(await screen.findByLabelText('Team'),{target:{value:team.id}});
 expect(screen.getByText('Selected team: Fictional Team')).toBeTruthy();
 const grant=await screen.findByRole('button',{name:'GRANT NUTRITION ACCESS'});expect(grant).toBeDisabled();
 fireEvent.click(screen.getByLabelText(/confirmed my own age/));expect(grant).toBeDisabled();fireEvent.click(screen.getByLabelText(/agree to share/));expect(grant).toBeDisabled();fireEvent.change(screen.getByLabelText("Current weight (kg)"),{target:{value:"70"}});fireEvent.change(screen.getByLabelText("Known ordinary gym-day maintenance (kcal)"),{target:{value:"2300"}});fireEvent.click(screen.getByLabelText(/Ordinary nutrition is appropriate/));fireEvent.click(grant);
 await waitFor(()=>expect(controller.coachNutritionConsent).toHaveBeenCalledWith({team:team.id,consent:true,adultEligible:true,safety:{kg:70,maintenance:2300,standardNutrition:true}}));
 fireEvent.click(await screen.findByRole('button',{name:'ACCEPT TARGET…'}));expect(controller.coachNutritionAccept).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM'}));await waitFor(()=>expect(controller.coachNutritionAccept).toHaveBeenCalledWith({target:'n',confirmed:true}));
 fireEvent.change(await screen.findByLabelText('Date'),{target:{value:'2026-12-28'}});expect(await screen.findByText(/Matching accepted training target/)).toBeTruthy();fireEvent.change(screen.getByLabelText('Self-reported summary'),{target:{value:'partly-on-plan'}});
 expect(screen.getByRole('button',{name:'SHARE SUMMARY'})).toBeDisabled();fireEvent.click(screen.getByLabelText('Share this summary only'));fireEvent.click(screen.getByRole('button',{name:'SHARE SUMMARY'}));await waitFor(()=>expect(controller.coachNutritionCheckin).toHaveBeenCalledWith({target:'n',day:'2026-12-28',summary:'partly-on-plan',share:true}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'REVOKE NUTRITION ACCESS…'})).not.toBeDisabled());fireEvent.click(screen.getByRole('button',{name:'REVOKE NUTRITION ACCESS…'}));fireEvent.click(screen.getByRole('button',{name:'CONFIRM'}));await waitFor(()=>expect(controller.coachNutritionRevoke).toHaveBeenCalledWith({team:'t',athlete:'athlete',confirmed:true}));
 await waitFor(()=>expect(screen.queryByText(/2400 kcal/)).toBeNull());
});
it('coach cannot enter a target when separate access has not been granted',async()=>{
 const controller={coachNutritionView:vi.fn(async()=>{throw Error('Nutrition access is not granted');})};render(<CoachNutritionPanel controller={controller} role="coach" account={{id:'c'}} team="t" athlete="athlete"/>);
 fireEvent.click(screen.getByRole('button',{name:'NUTRITION PREVIEW (DEV)'}));expect((await screen.findByRole('status')).textContent).toMatch(/not granted/);expect(screen.queryByRole('button',{name:'PROPOSE TARGET'})).toBeNull();
});

it('labels historical shared nutrition summary by the original target, not by a current day classification',async()=>{
 const target={id:'historic-rest',dayType:'rest',effective:'2026-12-28',accepted:1,kcal:2400,protein:150,carbs:270,fat:80};
 const controller={coachNutritionView:vi.fn(async()=>({targets:[target],checkins:[{target:target.id,day:'2026-12-29',summary:'partly-on-plan'}]}))};
 render(<CoachNutritionPanel controller={controller} role="coach" account={{id:'c'}} team="t" athlete="athlete"/>);
 fireEvent.click(screen.getByRole('button',{name:'NUTRITION PREVIEW (DEV)'}));
 expect(await screen.findByText(/shared against rest target from 2026-12-28 \(historical self-report, not a current day classification\)/)).toBeTruthy();
});
