import {answerAge} from './test-age.js';
import React from 'react';
import {describe,it,expect,afterEach,vi} from 'vitest';
import {render,screen,cleanup,fireEvent,waitFor,within} from '@testing-library/react';
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {queueTimerAlerts,queueLiveActivity,playNativeCue,nativeKeepAwake} from './native-timekeeper.js';
import {visibleTabs,openSettingsSection} from './revised-test-navigation.jsx';
const {disableBackup}=vi.hoisted(()=>({disableBackup:vi.fn(async()=>{})}));
vi.mock('./native-account-runtime.js',()=>({getNativeAccountRuntime:()=>({controller:{disableBackup}})}));
vi.mock('./native-timekeeper.js',()=>({queueEndAlert:vi.fn(async()=>{}),queueTimerAlerts:vi.fn(async()=>{}),queueLiveActivity:vi.fn(async()=>{}),nativeKeepAwake:vi.fn(async()=>{}),nativeImpact:vi.fn(async()=>{}),playNativeCue:vi.fn(async()=>({started:true,outputVolume:1}))}));
const original=window.storage;
const now=Date.parse('2026-12-21T06:00:00Z');
const inputs={booked:false,spp:true};
const settings={start:'2026-12-21',v12:true,v16:true,welcome:false,sound:true,nativeLiveClock:true,plans:[{from:'2026-12-21',made:'2026-12-20',inputs}],season:inputs};
const log={synthetic:{sets:[{w:'100',r:'5',ok:true}]}};
const timer={version:1,endAt:now+18000,timer:{steps:[{s:60,t:'r',l:'REST'}],i:0,left:50,run:true,title:'REST',kind:'rest',done:false}};
let disk,fail,transactions;
function makeDisk(){disk={'o8s-migrated':'true','o8s-settings':JSON.stringify(settings),'o8s-log':JSON.stringify(log),'o8s-notes':JSON.stringify({synthetic:'memo'}),'o8s-physique-reference':'synthetic-private-photo','o8s-native-timer':JSON.stringify(timer)};transactions=[];fail=false;}
async function boot(){window.storage=createNativeStorage({async write({values={},remove=[]}){
 if(Object.keys(values).length>5){transactions.push({values,backupPaused:disableBackup.mock.calls.length>0}); if(fail)throw Error('synthetic atomic failure');}
 Object.assign(disk,values);for(const k of remove)delete disk[k];
}},disk);render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());}
async function reset(){await waitFor(()=>expect(screen.getByTestId('timer-count')).toHaveTextContent('0:18'));fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(within(screen.getByTestId('more-menu')).getByRole('button',{name:'Settings'}));openSettingsSection('reset');fireEvent.click(screen.getByRole('button',{name:'RESET ALL DATA…'}));fireEvent.click(screen.getByRole('button',{name:'WIPE EVERYTHING'}));}
afterEach(()=>{cleanup();window.storage=original;vi.useRealTimers();vi.unstubAllEnvs();vi.clearAllMocks();});
describe('native full reset',()=>{
 it('atomically clears private records and a running clock, cancels native activity and alerts, and opens Welcome after relaunch',async()=>{
   vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(now);makeDisk();await boot();
   await waitFor(()=>expect(queueTimerAlerts).toHaveBeenLastCalledWith([{at:now+8000,kind:'clacker'},{at:now+15000,kind:'steel-tick'},{at:now+16000,kind:'steel-tick'},{at:now+17000,kind:'steel-tick'},{at:now+18000,kind:'rest-end'}]));await waitFor(()=>expect(queueLiveActivity).toHaveBeenLastCalledWith(expect.objectContaining({active:true})));await reset();
   await answerAge();await waitFor(()=>expect(screen.getByTestId('welcome')).toHaveTextContent('GET STARTED'));
   expect(JSON.parse(disk['o8s-settings']).welcome).toBe(true);expect(JSON.parse(disk['o8s-log'])).toEqual({});expect(JSON.parse(disk['o8s-notes'])).toEqual({});expect(disk['o8s-physique-reference']).toBe('');expect(disk['o8s-native-timer']).toBe('null');expect(transactions[0].backupPaused).toBe(true);expect(transactions[0].values['o8s-native-timer']).toBe('null');
   await waitFor(()=>expect(queueTimerAlerts).toHaveBeenLastCalledWith([]));await waitFor(()=>expect(queueLiveActivity).toHaveBeenLastCalledWith({active:false}));await waitFor(()=>expect(nativeKeepAwake).toHaveBeenLastCalledWith(false));expect(screen.queryByTestId('timer-count')).not.toBeInTheDocument();vi.setSystemTime(now+18001);expect(playNativeCue).not.toHaveBeenCalled();cleanup();await boot();await waitFor(()=>expect(screen.getByTestId('welcome')).toHaveTextContent('GET STARTED'));expect(screen.queryByTestId('timer-count')).not.toBeInTheDocument();
 },30000);
 it('a head check still open comes through a full reset, and nothing else does',async()=>{
   vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(now);makeDisk();disk['o8s-settings']=JSON.stringify({...settings,head:{'2026-11-07':{a:'yes',at:'2026-11-08'},'2026-05-02':{a:'no'}}});await boot();await reset();
   await waitFor(()=>expect(JSON.parse(disk['o8s-settings']).welcome).toBe(true));expect(JSON.parse(disk['o8s-settings']).head).toEqual({'2026-11-07':{a:'yes',at:'2026-11-08'}});expect(JSON.parse(disk['o8s-log'])).toEqual({});
 },30000);
 it('does not wipe records or end the old clock if the atomic write fails',async()=>{
   vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(now);makeDisk();await boot();fail=true;await reset();await waitFor(()=>expect(screen.getByTestId('toast')).toHaveTextContent('Restore failed. Your previous records are unchanged.'));expect(JSON.parse(disk['o8s-log'])).toEqual(log);expect(disk['o8s-physique-reference']).toBe('synthetic-private-photo');expect(JSON.parse(disk['o8s-native-timer']).timer.kind).toBe('rest');expect(screen.queryByTestId('welcome')).not.toBeInTheDocument();expect(screen.getByTestId('timer-count')).toHaveTextContent('0:18');
 },30000);
});
