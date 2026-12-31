import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,within,waitFor,cleanup} from '@testing-library/react';
const bridges=vi.hoisted(()=>({health:{requestRead:vi.fn(),latest:vi.fn()},strap:{status:vi.fn(async()=>({phase:'idle',workoutProof:null}))},watch:{status:vi.fn(async()=>({capture:null}))}}));
vi.mock('@capacitor/core',async original=>{const actual=await original();return {...actual,Capacitor:{...actual.Capacitor,isNativePlatform:()=>true,getPlatform:()=>'ios'},registerPlugin:(name,opts)=>({FighterHealth:bridges.health,FighterHeartRate:bridges.strap,FighterWatch:bridges.watch}[name]||actual.registerPlugin(name,opts))};});
vi.mock('./native-timekeeper.js',()=>({queueEndAlert:vi.fn(async()=>{}),queueTimerAlerts:vi.fn(async()=>{}),queueLiveActivity:vi.fn(async()=>{}),nativeKeepAwake:vi.fn(async()=>{}),nativeImpact:vi.fn(async()=>{}),playNativeCue:vi.fn(async()=>{})}));
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {openWholeDay,openExerciseRow} from './revised-test-navigation.jsx';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
const saved=window.storage;
afterEach(()=>{cleanup();window.storage=saved;vi.unstubAllEnvs();vi.useRealTimers();});
describe('actual Today fixed programme morning numbers card',()=>{
 it('reviews today’s Apple Health readings on that card, fills both existing fields, and never changes a stored readiness level',async()=>{
  vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});const now=new Date(2027,0,4,6).getTime();vi.setSystemTime(now);
  bridges.health.requestRead.mockResolvedValue({available:true,requestCompleted:true});bridges.health.latest.mockResolvedValue({available:true,readings:{restingHeartRate:{value:54,measuredAt:now-60000},hrv:{value:39,measuredAt:now-1000}}});
  const SPP={booked:false,classic:false,spp:true,fitness:'moderate',rounds:6,mins:3,rest:60,weighIn:'before',emphasis:'none'};
  const st={welcome:false,v12:true,v16:true,start:'2027-01-04',sound:false,season:SPP,plans:[{from:'2027-01-04',made:'2027-01-01',inputs:SPP}],measurementMode:'both'};
  const disk={'o8s-settings':JSON.stringify(st),'o8s-migrated':'true','o8s-log':'{}','o8s-ready':JSON.stringify({'mSw1-mon':'R'}),[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify({morning:'apple-watch',workout:'chest-strap'})};
  window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
  render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
  openWholeDay();for(let k=0;k<8;k++){const b=document.querySelector('[data-chapter] [aria-expanded=false]');if(!b)break;fireEvent.click(b);}
  const row=[...document.querySelectorAll('[data-flow-name]')].find(e=>e.getAttribute('data-flow-name')==='Resting heart rate and HRV');
  expect(row).toBeTruthy();openExerciseRow(row);
  const card=screen.getByTestId('now-card');
  const read=await within(card).findByRole('button',{name:'START SCAN'});fireEvent.click(read);
  const use=await within(card).findByRole('button',{name:'USE THESE READINGS'});
  expect(JSON.parse(disk['o8s-morning']||'{}')['2027-01-04']?.rhr).toBeUndefined();fireEvent.click(use);
  await waitFor(()=>expect(JSON.parse(disk['o8s-morning'])['2027-01-04']).toMatchObject({rhr:'54',hrv:'39',nativeMorning:{hrv:{source:'apple-health',metric:'SDNN'}}}));
  expect([...card.querySelectorAll('input')].map(x=>x.value)).toEqual(expect.arrayContaining(['54','39']));
  expect(JSON.parse(disk['o8s-ready'])['mSw1-mon']).toBe('R');expect(within(card).getByLabelText('Confirmed morning sensor readings')).toHaveTextContent(/not used for training advice/i);
  const fields=[...card.querySelectorAll('input')].filter(x=>['54','39'].includes(x.value));expect(fields).toHaveLength(2);fields.forEach(x=>expect(x).toBeDisabled());
  fireEvent.click(within(card).getByText('Reading details'));fireEvent.click(within(card).getByRole('button',{name:'ENTER MANUALLY INSTEAD'}));await waitFor(()=>expect(JSON.parse(disk['o8s-morning'])['2027-01-04']).toMatchObject({rhr:'',hrv:''}));expect(JSON.parse(disk['o8s-morning'])['2027-01-04'].nativeMorning).toBeUndefined();expect(JSON.parse(disk['o8s-ready'])['mSw1-mon']).toBe('R');
 },30000);
});
