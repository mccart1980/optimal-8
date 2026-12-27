import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup,within,waitFor,fireEvent,act} from '@testing-library/react';
import {createNativeStorage} from '../native-storage.js';
import {visibleTabs,openSettingsSection} from '../revised-test-navigation.jsx';
const fixture=vi.hoisted(()=>({sensor:null}));
vi.mock('@capacitor/core',async orig=>{const real=await orig();return {...real,registerPlugin:(name,...args)=>name==='FighterHeartRate'?fixture.sensor:real.registerPlugin(name,...args)};});
import App from '../App.jsx';
const saved=window.storage;afterEach(()=>{cleanup();window.storage=saved;vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear()});
async function boot(enabled){
 vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_PERFORMANCE_LAB',enabled?'true':'false');
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,28,12));
 const morning={'2026-12-27':{hrv:'57',rhr:'63'}},log={historic:{hr:'168',bs:'0.65'}};
 let disk={'o8s-settings':JSON.stringify({welcome:false,v12:true,v16:true,start:'2026-12-28',colours:'fighter',sound:false,measurementMode:'monitor',season:{booked:false,spp:true},plans:[{from:'2026-12-28',made:'2026-12-28',inputs:{booked:false,spp:true}}]}),'o8s-migrated':'true','o8s-morning':JSON.stringify(morning),'o8s-log':JSON.stringify(log)};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);
 render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(screen.getByRole('button',{name:'Settings',exact:true}));openSettingsSection('measure');return {disk,morning,log};
}
it('the production/default settings do not expose the new diagnostic or scan for a sensor',async()=>{
 fixture.sensor={scan:vi.fn(),status:vi.fn(),addListener:vi.fn()};
 await boot(false);expect(screen.queryByRole('region',{name:'Performance Lab heart-rate diagnostic'})).toBeNull();expect(fixture.sensor.scan).not.toHaveBeenCalled();expect(fixture.sensor.status).not.toHaveBeenCalled();
});
it('actual flagged native Measurements lets an athlete see a live diagnostic without changing past records',async()=>{
 const idle={phase:'idle',devices:[],selectedId:null,connectionId:null},discovered={...idle,phase:'scan-finished',devices:[{id:'h10-test',name:'Polar H10 fixture'}]},connected={...discovered,phase:'connected',selectedId:'h10-test',connectionId:'test-1'},handlers={};
 fixture.sensor={addListener:vi.fn(async(e,h)=>{handlers[e]=h;return {remove:async()=>{}}}),status:vi.fn(async()=>idle),scan:vi.fn(async()=>discovered),connect:vi.fn(async()=>connected),close:vi.fn(async()=>idle)};
 const {disk,morning,log}=await boot(true);const sources=within(await screen.findByRole('region',{name:'Performance Lab source settings'}));
 expect(sources.getByRole('radio',{name:'Chest strap'})).not.toBeChecked();
 expect(screen.queryByRole('region',{name:'Performance Lab heart-rate diagnostic'})).toBeNull();
 fireEvent.click(sources.getByRole('radio',{name:'Apple Watch'}));
 expect(sources.getByText(/Live Watch connection is not yet available/)).toBeTruthy();
 expect(fixture.sensor.scan).not.toHaveBeenCalled();expect(screen.queryByRole('region',{name:'Performance Lab heart-rate diagnostic'})).toBeNull();
 fireEvent.click(sources.getByRole('radio',{name:'Apple Watch on wrist'}));
 fireEvent.click(sources.getByRole('radio',{name:'Chest strap'}));
 expect(sources.getByRole('radio',{name:'Apple Watch on wrist'})).toBeChecked();
 await waitFor(()=>expect(JSON.parse(disk['o8s-settings']).performanceSource).toEqual({heartRate:'chest-strap',motion:'apple-watch'}));
 const panel=within(await screen.findByRole('region',{name:'Performance Lab heart-rate diagnostic'}));
 await waitFor(()=>expect(panel.getByRole('button',{name:'FIND HEART-RATE SENSOR'})).toBeEnabled());
 expect(fixture.sensor.scan).not.toHaveBeenCalled();
 fireEvent.click(panel.getByRole('button',{name:'FIND HEART-RATE SENSOR'}));fireEvent.click(await panel.findByRole('button',{name:'CONNECT Polar H10 fixture'}));await panel.findByText('Connected');
 const packet=sequence=>({deviceId:'h10-test',connectionId:'test-1',sequence,receivedAt:Date.now(),receiptMonotonicMs:sequence*1000,bytes:[22,75,0,4]});
 act(()=>handlers.packet(packet(1)));expect(panel.getByText('75 bpm')).toBeTruthy();
 fireEvent.click(panel.getByRole('button',{name:'START REFERENCE CAPTURE'}));
 expect(panel.getByText('Settling: 60 seconds remaining')).toBeTruthy();
 act(()=>{for(let i=2;i<=61;i++)handlers.packet(packet(i));});
 expect(panel.getByText('Capturing beat intervals: 300 seconds remaining')).toBeTruthy();
 act(()=>{for(let i=62;i<=361;i++)handlers.packet(packet(i));});
 expect(panel.getByText(/Reference capture complete: 300 intervals received over 300 seconds/)).toBeTruthy();
 expect(panel.getByText(/HRV quality is unvalidated/)).toBeTruthy();
 fireEvent.click(panel.getByRole('button',{name:'START REFERENCE CAPTURE'}));
 act(()=>handlers.packet(packet(363)));
 expect(panel.getByText('A gap interrupted the recording.')).toBeTruthy();
 expect(panel.queryByText(/Reference capture complete/)).toBeNull();
 fireEvent.click(sources.getByRole('radio',{name:'Apple Watch'}));
 await waitFor(()=>expect(screen.queryByRole('region',{name:'Performance Lab heart-rate diagnostic'})).toBeNull());
 expect(fixture.sensor.close).toHaveBeenCalled();
 expect(sources.getByRole('radio',{name:'Apple Watch on wrist'})).toBeChecked();
 expect(JSON.parse(disk['o8s-morning'])).toEqual(morning);expect(JSON.parse(disk['o8s-log'])).toEqual(log);
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'Today'}));
 await waitFor(()=>expect(screen.queryByRole('region',{name:'Performance Lab heart-rate diagnostic'})).toBeNull());
 expect(fixture.sensor.close).toHaveBeenCalled();expect(JSON.parse(disk['o8s-morning'])).toEqual(morning);
},20000);

it('explicit bounded native connection proof survives navigation, can be reopened and ends before changing HR source',async()=>{
 const idle={phase:'idle',devices:[],selectedId:null,connectionId:null},discovered={...idle,phase:'scan-finished',devices:[{id:'h10-test',name:'Polar H10 fixture'}]},connected={...discovered,phase:'connected',selectedId:'h10-test',connectionId:'test-1'};
 let native=idle;
 const proof={sessionId:'workout-proof-1',active:true,elapsedMs:30000,observedCount:19,invalidCount:1,interruptions:1,sampledCoverageMs:16000,missingCoverageMs:14000,observedPeakBpm:171,meanSampledBpm:130,currentBpm:null,compareOnly:true};
 const mock={addListener:vi.fn(async()=>({remove:async()=>{}})),status:vi.fn(async()=>native),
  scan:vi.fn(async()=>{native=discovered;return native}),connect:vi.fn(async()=>{native=connected;return native}),
  startWorkoutProof:vi.fn(async()=>{native={...connected,workoutProof:proof,stateVersion:3};return native}),
  releaseDiagnostic:vi.fn(async()=>native),
  close:vi.fn(async()=>{native={...idle,workoutProof:{...proof,active:false,reason:'stopped'},stateVersion:4};return native})};
 fixture.sensor=mock;
 const {disk,morning,log}=await boot(true);
 let sources=within(await screen.findByRole('region',{name:'Performance Lab source settings'}));
 fireEvent.click(sources.getByRole('radio',{name:'Chest strap'}));let panel=within(await screen.findByRole('region',{name:'Performance Lab heart-rate diagnostic'}));
 await waitFor(()=>expect(panel.getByRole('button',{name:'FIND HEART-RATE SENSOR'})).toBeEnabled());
 expect(mock.startWorkoutProof).not.toHaveBeenCalled();
 fireEvent.click(panel.getByRole('button',{name:'FIND HEART-RATE SENSOR'}));
 fireEvent.click(await panel.findByRole('button',{name:'CONNECT Polar H10 fixture'}));
 fireEvent.click(await panel.findByRole('button',{name:'START WORKOUT CONNECTION TEST'}));
 await panel.findByText(/Connection test running/);
 expect(panel.getByText(/171 bpm \(not confirmed HRmax\)/)).toBeTruthy();
 expect(panel.getByText(/16s observed \/ 14s unobserved/)).toBeTruthy();
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'Today'}));
 await waitFor(()=>expect(screen.queryByRole('region',{name:'Performance Lab heart-rate diagnostic'})).toBeNull());
 expect(mock.releaseDiagnostic).toHaveBeenCalled();expect(mock.close).not.toHaveBeenCalled();
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));
 fireEvent.click(screen.getByRole('button',{name:'Settings',exact:true}));openSettingsSection('measure');
 panel=within(await screen.findByRole('region',{name:'Performance Lab heart-rate diagnostic'}));
 await panel.findByText(/Connection test running/);
 expect(mock.startWorkoutProof).toHaveBeenCalledTimes(1);
 sources=within(screen.getByRole('region',{name:'Performance Lab source settings'}));
 fireEvent.click(sources.getByRole('radio',{name:'Apple Watch'}));
 await waitFor(()=>expect(screen.queryByRole('region',{name:'Performance Lab heart-rate diagnostic'})).toBeNull());
 expect(mock.close).toHaveBeenCalledTimes(1);expect(native.workoutProof.active).toBe(false);
 expect(JSON.parse(disk['o8s-morning'])).toEqual(morning);expect(JSON.parse(disk['o8s-log'])).toEqual(log);
},20000);
