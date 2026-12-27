import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,cleanup,fireEvent,waitFor,within,act} from '@testing-library/react';
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {visibleTabs,openSettingsSection} from './revised-test-navigation.jsx';
import {listNativeSpeechVoices,speakNativeInstruction,stopNativeSpeech,queueLiveActivity} from './native-timekeeper.js';
import {SPRINT_VOICE_PREVIEW_SAMPLES,TEMPO_VOICE_PREVIEW_CUES,workoutSpeechAllowed} from './sprint-voice-preview.js';
import {NativeVoiceSettings} from './native-voice-settings.jsx';
const saved=window.storage;
vi.mock('./native-timekeeper.js',()=>({queueEndAlert:vi.fn(async()=>{}),queueTimerAlerts:vi.fn(async()=>{}),queueLiveActivity:vi.fn(async()=>{}),nativeKeepAwake:vi.fn(async()=>{}),nativeImpact:vi.fn(async()=>{}),playNativeCue:vi.fn(async()=>({started:true,outputVolume:1})),listNativeSpeechVoices:vi.fn(async()=>({voices:[{id:'british',name:'British voice',language:'en-GB',quality:2},{id:'american',name:'American voice',language:'en-US',quality:1}]})),speakNativeInstruction:vi.fn(async()=>({started:true})),stopNativeSpeech:vi.fn(async()=>{}),timerAlertPermission:vi.fn(async()=>({enabled:false})),requestTimerAlerts:vi.fn(async()=>({enabled:true}))}));
afterEach(()=>{cleanup();window.storage=saved;vi.useRealTimers();vi.unstubAllEnvs();vi.clearAllMocks();});
it('offers installed iPhone voices and coaching styles, previews choice, saves without implicitly enabling speech',async()=>{
 vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,21,15));
 const inputs={booked:false,spp:true};const disk={'o8s-migrated':'true','o8s-settings':JSON.stringify({start:'2026-12-21',v12:true,v16:true,welcome:false,sound:true,plans:[{from:'2026-12-21',made:'2026-12-21',inputs}],season:inputs})};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(within(screen.getByTestId('more-menu')).getByRole('button',{name:'Settings'}));openSettingsSection('sound');fireEvent.click(screen.getByRole('button',{name:'COACHING VOICE TEST'}));
 const voice=await screen.findByRole('combobox',{name:'Timer voice'});await waitFor(()=>expect(listNativeSpeechVoices).toHaveBeenCalled());await waitFor(()=>expect(within(voice).getByText(/British voice/)).toBeTruthy());
 expect(screen.getByText(/simulated voice sequence, not a running timer or live distance measurement/)).toBeTruthy();
 fireEvent.change(voice,{target:{value:'british'}});fireEvent.click(screen.getByRole('button',{name:'Aggressive / intense coach'}));fireEvent.click(screen.getByRole('button',{name:'TEST SPRINT VOICE'}));await waitFor(()=>expect(speakNativeInstruction).toHaveBeenCalledWith(SPRINT_VOICE_PREVIEW_SAMPLES.intense,'british',true,'intense'));
 expect(new Set(Object.values(SPRINT_VOICE_PREVIEW_SAMPLES)).size).toBe(3);
 fireEvent.click(screen.getByRole('button',{name:'STOP VOICE TEST'}));expect(await screen.findByText('Voice test stopped.')).toBeTruthy();expect(stopNativeSpeech).toHaveBeenCalled();
 await waitFor(()=>expect(JSON.parse(disk['o8s-settings'])).toMatchObject({spokenVoice:'british',spokenStyle:'intense'}));expect(JSON.parse(disk['o8s-settings']).spokenCues).not.toBe(true);
 fireEvent.click(screen.getByText('Start and finish prompts'));fireEvent.click(screen.getByText('Round and phase calls'));
 await waitFor(()=>expect(JSON.parse(disk['o8s-settings'])).toMatchObject({spokenStartFinish:false,spokenPhaseCalls:false}));
 expect(queueLiveActivity).not.toHaveBeenCalledWith(expect.objectContaining({active:true}));
 openSettingsSection('cycle');fireEvent.click(within(document.getElementById('set-cycle')).getByRole('button',{name:'0:30'}));fireEvent.click(within(document.getElementById('set-cycle')).getByRole('button',{name:'START 0:30 REST'}));await waitFor(()=>expect(queueLiveActivity).toHaveBeenCalledWith(expect.objectContaining({active:true})));expect(speakNativeInstruction).toHaveBeenCalledTimes(1);
},30000);


it('plays the actual sample for each selected installed voice and coaching style, and keeps the stop and failure response independent of workout speech',async()=>{
 const Wrapper=()=>{const [st,setSt]=React.useState({spokenCues:false});return <NativeVoiceSettings st={st} upd={patch=>setSt(x=>({...x,...patch}))}/>;};
 render(<Wrapper/>);
 const voice=await screen.findByRole('combobox',{name:'Timer voice'});
 await waitFor(()=>expect(within(voice).getByText(/British voice/)).toBeTruthy());
 for(const [id,label,selected] of [['conversational','Conversational','british'],['motivational','Motivational','american'],['intense','Aggressive / intense coach','british']]){
  fireEvent.change(voice,{target:{value:selected}});fireEvent.click(screen.getByRole('button',{name:label}));fireEvent.click(screen.getByRole('button',{name:'TEST SPRINT VOICE'}));await waitFor(()=>expect(speakNativeInstruction).toHaveBeenCalledWith(SPRINT_VOICE_PREVIEW_SAMPLES[id],selected,true,id));
  expect(SPRINT_VOICE_PREVIEW_SAMPLES[id]).toMatch(/Five metres/i);expect(SPRINT_VOICE_PREVIEW_SAMPLES[id]).toMatch(/halfway/i);expect(SPRINT_VOICE_PREVIEW_SAMPLES[id]).toMatch(/ease down/i);expect(SPRINT_VOICE_PREVIEW_SAMPLES[id].length).toBeLessThanOrEqual(240);
 }
 fireEvent.click(screen.getByRole('button',{name:'STOP VOICE TEST'}));expect(await screen.findByText('Voice test stopped.')).toBeTruthy();
 speakNativeInstruction.mockResolvedValueOnce({started:false});fireEvent.click(screen.getByRole('button',{name:'TEST SPRINT VOICE'}));
 expect(await screen.findByText(/That voice could not be played/)).toBeTruthy();
 expect(queueLiveActivity).not.toHaveBeenCalledWith(expect.objectContaining({active:true}));
});

it('paces the sample through lowering, hold and drive on the selected native voice, cancels pending cues when stopped, and does not start a workout',async()=>{
 render(<NativeVoiceSettings st={{spokenVoice:'american',spokenStyle:'conversational',spokenCues:false}} upd={()=>{}}/>);
 const voice=await screen.findByRole('combobox',{name:'Timer voice'});await waitFor(()=>expect(within(voice).getByText(/American voice/)).toBeTruthy());
 vi.useFakeTimers({toFake:['Date','setTimeout','clearTimeout']});
 const actual=[];speakNativeInstruction.mockImplementation(async(text,voice,loud,style)=>{actual.push({text,at:Date.now(),voice,loud,style});return {started:true}});
 fireEvent.click(screen.getByRole('button',{name:'TEST LIFT VOICE'}));
 await act(async()=>{await vi.advanceTimersByTimeAsync(0)});
 expect(screen.getByText(/Lift voice demonstration: 3 seconds lower/)).toBeTruthy();
 await act(async()=>{await vi.advanceTimersByTimeAsync(7600)});
 expect(speakNativeInstruction.mock.calls.map(c=>c[0])).toEqual(TEMPO_VOICE_PREVIEW_CUES.map(c=>c.text));
 expect(speakNativeInstruction.mock.calls.every(c=>c[1]==='american'&&c[2]===true&&c[3]==='conversational')).toBe(true);
 for(let i=1;i<actual.length;i++)expect(actual[i].at-actual[i-1].at).toBe(TEMPO_VOICE_PREVIEW_CUES[i].at-TEMPO_VOICE_PREVIEW_CUES[i-1].at);
 await act(async()=>{await vi.advanceTimersByTimeAsync(2000)});expect(screen.getByText('Lift voice demonstration finished.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'TEST LIFT VOICE'}));await act(async()=>{await vi.advanceTimersByTimeAsync(2200)});
 fireEvent.click(screen.getByRole('button',{name:'STOP VOICE TEST'}));await act(async()=>{await vi.advanceTimersByTimeAsync(0)});const count=speakNativeInstruction.mock.calls.length;
 await act(async()=>{await vi.advanceTimersByTimeAsync(10000)});expect(speakNativeInstruction).toHaveBeenCalledTimes(count);expect(screen.getByText('Voice test stopped.')).toBeTruthy();
 expect(queueLiveActivity).not.toHaveBeenCalledWith(expect.objectContaining({active:true}));
});

it('treats native bell and speech switches independently, and lets phase and start/end prompts be disabled separately',()=>{
 const settings={native:true,bellsOn:false,spokenCues:true,startFinish:true,phaseCalls:true};
 expect(workoutSpeechAllowed({...settings,kind:'start-end'})).toBe(true);
 expect(workoutSpeechAllowed({...settings,startFinish:false,kind:'start-end'})).toBe(false);
 expect(workoutSpeechAllowed({...settings,startFinish:false,kind:'phase'})).toBe(true);
 expect(workoutSpeechAllowed({...settings,phaseCalls:false,kind:'phase'})).toBe(false);
 expect(workoutSpeechAllowed({...settings,spokenCues:false,kind:'start-end'})).toBe(false);
 expect(workoutSpeechAllowed({...settings,native:false,kind:'phase'})).toBe(false);
});

it('actually speaks an enabled native rest prompt when boxing sounds are off',async()=>{
 vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,21,15));
 const inputs={booked:false,spp:true};const disk={'o8s-migrated':'true','o8s-settings':JSON.stringify({start:'2026-12-21',v12:true,v16:true,welcome:false,sound:false,spokenCues:true,spokenStartFinish:true,spokenPhaseCalls:false,spokenStyle:'conversational',spokenVoice:'british',plans:[{from:'2026-12-21',made:'2026-12-21',inputs}],season:inputs})};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(within(screen.getByTestId('more-menu')).getByRole('button',{name:'Settings'}));openSettingsSection('cycle');
 fireEvent.click(within(document.getElementById('set-cycle')).getByRole('button',{name:'0:30'}));fireEvent.click(within(document.getElementById('set-cycle')).getByRole('button',{name:'START 0:30 REST'}));
 await waitFor(()=>expect(speakNativeInstruction).toHaveBeenCalledWith('rest','british',true,'conversational'),{timeout:3500});
 expect(JSON.parse(disk['o8s-settings']).sound).toBe(false);
},30000);

it('does not let a preview interrupt an active or paused workout timer',async()=>{
 const {rerender}=render(<NativeVoiceSettings st={{spokenVoice:'british'}} upd={()=>{}} blocked/>);
 const voice=await screen.findByRole('combobox',{name:'Timer voice'});await waitFor(()=>expect(within(voice).getByText(/British voice/)).toBeTruthy());
 expect(screen.getByRole('button',{name:'TEST SPRINT VOICE'})).toBeDisabled();expect(screen.getByRole('button',{name:'TEST LIFT VOICE'})).toBeDisabled();
 expect(screen.getByText('Finish or close the workout timer before testing a voice.')).toBeTruthy();
 expect(speakNativeInstruction).not.toHaveBeenCalled();expect(stopNativeSpeech).not.toHaveBeenCalled();
 rerender(<NativeVoiceSettings st={{spokenVoice:'british'}} upd={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'TEST SPRINT VOICE'}));await waitFor(()=>expect(speakNativeInstruction).toHaveBeenCalled());
 rerender(<NativeVoiceSettings st={{spokenVoice:'british'}} upd={()=>{}} blocked/>);
 await waitFor(()=>expect(stopNativeSpeech).toHaveBeenCalled());
});
