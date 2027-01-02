import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {CoachDemo,coachDemoAllowed,makeCoachDemo} from './coach-demo.jsx';
import {createNativeStorage} from './native-storage.js';
import {visibleTabs} from './revised-test-navigation.jsx';
import App from './App.jsx';
const storage=window.storage;
afterEach(()=>{cleanup();window.storage=storage;vi.unstubAllEnvs();vi.restoreAllMocks();vi.useRealTimers();localStorage.clear();});

it('only an adult with the native beta identity has access, irrespective of live coach development flags',()=>{
 const beta={MODE:'native',VITE_FIGHTER_PRODUCT_VARIANT:'beta',VITE_FIGHTER_COACH_DEV:'false'};
 expect(coachDemoAllowed(18,beta)).toBe(true);expect(coachDemoAllowed(30,beta)).toBe(true);
 for(const age of [undefined,null,17,15,101,'30'])expect(coachDemoAllowed(age,beta)).toBe(false);
 for(const env of [{...beta,MODE:'production'},{...beta,VITE_FIGHTER_PRODUCT_VARIANT:'personal'},{MODE:'native'}])expect(coachDemoAllowed(30,env)).toBe(false);
});

it('fictional projections never invent reporting and no mutating or network methods exist',async()=>{
 const d=makeCoachDemo();expect(Object.keys(d.controller).sort()).toEqual(['coachAthleteWeek','coachRosterProgress']);
 const q=athlete=>d.controller.coachAthleteWeek({team:d.team,athlete,week:d.today});
 const report=await q('fictional-04');expect(report.days[0].completion).toBe('shared-not-completed');
 for(const athlete of ['fictional-07','fictional-08'])expect((await q(athlete)).days[0].completion).toBe('not-shared');
 for(const athlete of ['fictional-03','fictional-06'])expect((await q(athlete)).days.every(x=>x.kind==='unselected'&&x.completion==='not-applicable')).toBe(true);
 await expect(d.controller.coachRosterProgress({team:'real-team'})).rejects.toThrow();await expect(q('real-athlete')).rejects.toThrow();
 const progress=await d.controller.coachRosterProgress({team:d.team});expect(progress.members.find(m=>m.athlete==='fictional-08').weeks.every(w=>w.reports===null)).toBe(true);
});

it('actual roster, athlete week and progress are browsable but no client action, storage or network is available',async()=>{
 const fetchSpy=vi.spyOn(globalThis,'fetch');window.storage={get:vi.fn(),set:vi.fn(),transaction:vi.fn()};
 render(<CoachDemo/>);const root=within(screen.getByTestId('coach-demo'));
 expect(root.getByText(/No real client records, no account, nothing saved or sent/)).toBeTruthy();
 expect(root.getByText(/12 athletes/)).toBeTruthy();expect(root.getByRole('region',{name:'Needs you, 3'})).toBeTruthy();
 fireEvent.click(root.getByRole('button',{name:'View the week of Fictional athlete 04'}));
 let week=within(await root.findByRole('region',{name:'Selected athlete week'}));
 expect(await week.findByText(/0 completed · 1 reported not completed · 0 no report/)).toBeTruthy();
 fireEvent.click(week.getByRole('button',{name:'PREVIOUS'}));expect(await week.findByText(/2 completed · 1 reported not completed · 0 no report/)).toBeTruthy();
 fireEvent.click(week.getByRole('button',{name:'CLOSE REVIEW'}));
 fireEvent.click(root.getByRole('button',{name:'View the week of Fictional athlete 07'}));
 week=within(await root.findByRole('region',{name:'Selected athlete week'}));expect(await week.findByText(/0 completed · 0 reported not completed · 1 no report/)).toBeTruthy();
 fireEvent.click(root.getByRole('button',{name:'Fictional athlete 03, show details'}));
 expect(root.queryByRole('button',{name:/PROPOSE A PROGRAMME|ASSIGN PROGRAMME|REMOVE ACCESS|CREATE TEAM|INVITE|SIGN IN/i})).toBeNull();
 fireEvent.click(root.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));expect(await root.findByRole('article',{name:'Progress for Fictional athlete 08'})).toBeTruthy();
 const h=within(root.getByRole('article',{name:'Progress for Fictional athlete 08'}));expect(h.getAllByText(/reports not shared/).length).toBeGreaterThan(0);
 expect(fetchSpy).not.toHaveBeenCalled();expect(window.storage.set).not.toHaveBeenCalled();expect(window.storage.transaction).not.toHaveBeenCalled();
});

function boot(age,variant){
 vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_PRODUCT_VARIANT',variant);vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES','true');vi.stubEnv('VITE_FIGHTER_YOUTH_PATHWAY','true');vi.stubEnv('VITE_FIGHTER_COACH_DEV','false');
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2027,0,2,12));
 const disk={'o8s-migrated':'true','o8s-settings':JSON.stringify({welcome:false,v12:true,v16:true,start:'2026-12-28',colours:'fighter',sound:false,athleteProfile:{age,experience:'new'},season:{booked:false,spp:true},plans:[{from:'2026-12-28',made:'2026-12-28',inputs:{booked:false,spp:true}}]}),'o8s-log':JSON.stringify({fictionalOld:{sets:[{w:'20',r:'8',ok:true}]}})};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);
 return disk;
}
async function more(){await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));await screen.findByTestId('more-menu');}
it('actual adult beta More route opens the fictional demo without touching existing training or enabling Coach Mode',async()=>{
 const disk=boot(30,'beta');await more();const log=disk['o8s-log'],ledger=disk['o8s-adaptive-ledger'];
 fireEvent.click(await screen.findByRole('button',{name:/^Coach Demo/}));expect(await screen.findByTestId('coach-demo')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'Coach Mode'})).toBeNull();expect(disk['o8s-log']).toBe(log);expect(disk['o8s-adaptive-ledger']).toBe(ledger);
 expect(Object.keys(disk).filter(k=>/coach-demo|fictional-0/i.test(k))).toEqual([]);
});
it('actual adult personal app and youth beta do not see the demo route',async()=>{
 boot(30,'personal');await more();expect(screen.queryByRole('button',{name:/^Coach Demo/})).toBeNull();cleanup();vi.unstubAllEnvs();vi.useRealTimers();
 boot(16,'beta');expect(await screen.findByTestId('youth-shell')).toBeTruthy();expect(screen.queryByRole('button',{name:/^Coach Demo/})).toBeNull();expect(screen.queryByTestId('coach-demo')).toBeNull();
});
