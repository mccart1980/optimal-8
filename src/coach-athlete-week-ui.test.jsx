import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor,act} from '@testing-library/react';
import {CoachAthleteWeek} from './coach-athlete-week-ui.jsx';
afterEach(()=>{cleanup();vi.useRealTimers();});
const plus=(d,n)=>{const v=new Date(d+'T12:00:00Z');v.setUTCDate(v.getUTCDate()+n);return v.toISOString().slice(0,10);};
const plan={id:'fictional',title:'Fictional programme',prescription:'full'};
const payload=(week,filled=false)=>({week,today:'2026-12-31',nutritionGranted:filled,assignments:filled?[{...plan,effective:'2026-12-01',end:'2027-02-22',accepted:true,status:'accepted'}]:[],days:Array.from({length:7},(_,i)=>({
 date:plus(week,i),kind:filled?'gym':'unselected',assignment:filled?plan:null,plannedMinutes:filled?45:null,completion:filled?(plus(week,i)>'2026-12-31'?'future':'not-shared'):'not-applicable',...(filled?{nutrition:{dayType:'training',target:{id:'target',dayType:'training',effective:'2026-12-01',kcal:2400,protein:150,carbs:270,fat:80,accepted:1},checkins:[]}}:{})
}))});
it('clears previous scope immediately, ignores late old-member responses and shows an unavailable refresh without cached values',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));let oldResolve;
 const controller={coachAthleteWeek:vi.fn(({athlete,week})=>athlete==='a'?new Promise(r=>{oldResolve=()=>r(payload(week,true));}):Promise.resolve(payload(week)))};
 const {rerender}=render(<CoachAthleteWeek controller={controller} team="t" athlete="a" athleteLabel="First athlete" onClose={()=>{}}/>);
 await waitFor(()=>expect(oldResolve).toBeTypeOf('function'));
 rerender(<CoachAthleteWeek controller={controller} team="t" athlete="b" athleteLabel="Second athlete" onClose={()=>{}}/>);
 expect(await screen.findByText(/Nutrition access not granted/)).toBeTruthy();expect(screen.queryByText(/2400 kcal/)).toBeNull();
 await act(async()=>{oldResolve();});expect(screen.queryByText(/Fictional programme/)).toBeNull();expect(screen.queryByText(/2400 kcal/)).toBeNull();
 controller.coachAthleteWeek.mockImplementationOnce(async({week})=>payload(week,true));
 fireEvent.click(screen.getByRole('button',{name:'REFRESH WEEK'}));expect((await screen.findAllByText(/2400 kcal/)).length).toBeGreaterThan(0);
 controller.coachAthleteWeek.mockImplementationOnce(async()=>{throw Error('Forbidden');});
 fireEvent.click(screen.getByRole('button',{name:'REFRESH WEEK'}));expect(screen.queryAllByText(/2400 kcal/)).toHaveLength(0);expect(await screen.findByText(/Shared week is unavailable/)).toBeTruthy();
 expect(screen.queryByText(/Fictional programme/)).toBeNull();
});
it('navigates dated weeks and keeps unknown completion distinct from an explicit report',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
 const controller={coachAthleteWeek:vi.fn(async({week})=>{const p=payload(week,true);if(week<='2026-12-28'){p.days[0].completion='shared-completed';p.days[1].completion='shared-not-completed';}return p;})};
 render(<CoachAthleteWeek controller={controller} team="t" athlete="a" athleteLabel="First athlete" onClose={()=>{}}/>);
 expect(await screen.findByText('Completed · shared by athlete')).toBeTruthy();expect(screen.getByText('Not completed · shared by athlete')).toBeTruthy();expect(screen.getAllByText('No completion shared')).toHaveLength(2);expect(screen.getAllByText('Upcoming session')).toHaveLength(3);
 expect(screen.getByText(/1 completed · 1 reported not completed · 2 no report/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'PREVIOUS'}));await waitFor(()=>expect(controller.coachAthleteWeek).toHaveBeenLastCalledWith({team:'t',athlete:'a',week:'2026-12-21'}));
 await screen.findByText('Completed · shared by athlete');fireEvent.change(screen.getByLabelText(/Week of/),{target:{value:'2027-01-06'}});
 await waitFor(()=>expect(controller.coachAthleteWeek).toHaveBeenLastCalledWith({team:'t',athlete:'a',week:'2027-01-04'}));
});

it('fails closed when a projection unexpectedly contains raw fields or a malformed status',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
 const controller={coachAthleteWeek:vi.fn(async({week})=>{const p=payload(week,true);p.days[0].sets=[{weight:50}];return p;})};
 render(<CoachAthleteWeek controller={controller} team="t" athlete="a" athleteLabel="First athlete" onClose={()=>{}}/>);
 expect(await screen.findByText(/Shared week could not be verified/)).toBeTruthy();expect(screen.queryAllByText(/2400 kcal/)).toHaveLength(0);
});

it('does not label a legacy non-gym date as rest or match a nutrition target, but labels retained historical sharing',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
 const controller={coachAthleteWeek:vi.fn(async({week})=>{
  const p=payload(week,true);p.assignments[0].prescription='legacy';
  // Separate objects: do not mutate the shared test fixture.
  p.days=p.days.map(d=>({...d,assignment:{...d.assignment,prescription:'legacy'}}));
  p.days[1]={...p.days[1],kind:'legacy-non-gym',plannedMinutes:null,completion:'not-applicable',nutrition:{dayType:null,target:null,checkins:[{target:'former-rest',summary:'on-plan',effective:'2026-12-01',dayType:'rest'}]}};
  return p;
 })};
 render(<CoachAthleteWeek controller={controller} team="t" athlete="a" athleteLabel="First athlete" onClose={()=>{}}/>);
 expect(await screen.findByText(/Training or rest is unknown/)).toBeTruthy();
 const day=screen.getByRole('article',{name:'2026-12-29'});expect(day).toHaveTextContent('previously shared against rest target from 2026-12-01; not a current matching target');
 expect(day).not.toHaveTextContent('2400 kcal');expect(day).not.toHaveTextContent('Rest day target:');
 controller.coachAthleteWeek.mockImplementationOnce(async({week})=>{const p=payload(week,true);p.assignments[0].prescription='legacy';p.days=p.days.map(d=>({...d,assignment:{...d.assignment,prescription:'legacy'}}));p.days[1]={...p.days[1],kind:'legacy-non-gym',plannedMinutes:null,completion:'not-applicable',nutrition:{dayType:'rest',target:{...p.days[1].nutrition.target,dayType:'rest'},checkins:[]}};return p;});
 fireEvent.click(screen.getByRole('button',{name:'REFRESH WEEK'}));expect(await screen.findByText(/Shared week could not be verified/)).toBeTruthy();expect(screen.queryAllByText(/2400 kcal/)).toHaveLength(0);
});
