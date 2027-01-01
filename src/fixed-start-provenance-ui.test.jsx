import React from 'react';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
vi.mock('./native-workout-heart-rate-ui.jsx',async load=>{const actual=await load();return {...actual,WorkoutHeartRateSummary:({workoutId,startMs,endMs,blockId})=>blockId?null:<div data-testid="fixed-hr-bounds" data-workout={workoutId} data-start={startMs??''} data-end={endMs??''}/>};});
import App from './App.jsx';
const day='2027-02-16',dk='mSw7-tue',start=new Date(2027,1,16,3,30).getTime(),end=new Date(2027,1,16,5,32).getTime();
const SPP={booked:false,classic:false,spp:true,fitness:'moderate',rounds:6,mins:3,rest:60,weighIn:'before',emphasis:'none'};
const settings={macroBase:1,iron:false,sound:false,autoRest:true,medStage:1,breathStage:1,hardLevel:1,sitLen:30,v12:true,start:'2026-10-26',imStart:'2026-10-26',rangeStart:'2026-10-26',levelStart:'2026-10-26',program:'prep',easyPeak:'180',plans:[{from:'2027-01-04',made:'2027-01-01',inputs:SPP}],season:SPP};
const put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const saved=()=>JSON.parse(localStorage.getItem('o8s-log')||'{}');
async function boot(stamp){
 if(stamp!==undefined){put('o8s-settings',settings);put('o8s-ready',{[dk]:'G'});put('o8s-log',{[dk+'-check']:{a:['n','n','n','n','n']},[dk+'-actual-start']:stamp,[dk+'-wkend']:{at:'05:32',ts:end}});}
 render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
 fireEvent.click(document.querySelector('[data-tile="GYM"]'));const hero=screen.getByTestId('hero-go');expect(hero).toHaveTextContent('WORKOUT SUMMARY');fireEvent.click(hero);
 await screen.findByTestId('fixed-hr-bounds');
}
async function correct(value){fireEvent.click(screen.getByRole('button',{name:/actual start time/i}));fireEvent.change(screen.getByLabelText('Actual session start'),{target:{value}});fireEvent.click(screen.getByRole('button',{name:'Save time'}));await waitFor(()=>expect(screen.getByTestId('sum-time')).toHaveTextContent(/Manual start time/));}
beforeEach(()=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(end+60000);localStorage.clear();localStorage.setItem('o8s-migrated','true');});
afterEach(()=>{cleanup();vi.useRealTimers();});
describe('actual fixed summary display clock is separate from observed sensor bounds',()=>{
 it('manual correction preserves the genuine start across a relaunch and late summary retry',async()=>{
  await boot({at:'03:30',ts:start,d:day});
  expect(screen.getByTestId('fixed-hr-bounds')).toHaveAttribute('data-start',String(start));
  await correct('04:00');
  expect(screen.getByTestId('sum-time')).toHaveTextContent(/92 min|Time92 min/);
  expect(screen.getByTestId('fixed-hr-bounds')).toHaveAttribute('data-start',String(start));
  expect(saved()[dk+'-actual-start']).toMatchObject({at:'04:00',manual:true,d:day,observedTs:start});
  cleanup();await boot();
  expect(screen.getByTestId('sum-time')).toHaveTextContent(/Manual start time/);
  expect(screen.getByTestId('fixed-hr-bounds')).toHaveAttribute('data-start',String(start));
  expect(screen.getByTestId('fixed-hr-bounds')).toHaveAttribute('data-end',String(end));
 });
 it('wrong date observed stamp cannot authorize the summary window',async()=>{
  await boot({at:'03:30',ts:start,d:'2027-02-15'});
  expect(screen.getByTestId('fixed-hr-bounds')).toHaveAttribute('data-start','');
 });
 it('manual-only correction remains manual display, never sensor start evidence',async()=>{
  await boot({at:'04:00',manual:true,d:day});
  expect(screen.getByTestId('fixed-hr-bounds')).toHaveAttribute('data-start','');
  await correct('04:15');
  expect(screen.getByTestId('fixed-hr-bounds')).toHaveAttribute('data-start','');
  expect(saved()[dk+'-actual-start']).not.toHaveProperty('observedTs');
 });
});
