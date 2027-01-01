import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,act,cleanup} from '@testing-library/react';
const retry=vi.hoisted(()=>vi.fn(async()=>{}));
const record=vi.hoisted(()=>({kind:'workout-heart-rate',sessionId:'capture',workoutId:'workout',sourceKind:'chest-strap',startedAt:100000,elapsedMs:5000,reason:'phone-relaunched',trace:[{offsetMs:0,bpm:100,segment:0},{offsetMs:1000,bpm:110,segment:0}]}));
vi.mock('@capacitor/core',()=>({Capacitor:{isNativePlatform:()=>true,getPlatform:()=>'ios'},registerPlugin:()=>({})}));
vi.mock('./native-workout-heart-rate.js',()=>({readAutoWorkoutHR:async()=>({enabled:true}),ensureAutoWorkoutHR:vi.fn(),observeLinkedWorkoutHR:vi.fn(async()=>({owner:null,conflict:false,uncertain:false})),hrTracePaths:()=>[],metricsForWindow:()=>({mean:105,peak:110,coverage:.2}),saveAutomaticWorkoutHR:retry,liveWorkoutBlockReadout:async()=>[]}));
vi.mock('./performance-lab/sensor-diary.js',()=>({SENSOR_DIARY_KEY:'diary',readSensorDiary:async()=>({records:[record]})}));
import {WorkoutHeartRateSummary} from './native-workout-heart-rate-ui.jsx';
afterEach(()=>{cleanup();vi.unstubAllEnvs();vi.useRealTimers();retry.mockClear();});
describe('existing summary reconciliation',()=>{
 it('keeps retrying exact receipt acknowledgement even after the diary row is visible, without cleaning another scan',async()=>{
  vi.stubEnv('MODE','native');vi.useFakeTimers();
  await act(async()=>render(<WorkoutHeartRateSummary workoutId="workout" startMs={100000} endMs={115000}/>));
  expect(screen.getByText('Chest strap')).toBeTruthy();
  await act(async()=>vi.advanceTimersByTimeAsync(3100));
  expect(retry.mock.calls.length).toBeGreaterThanOrEqual(2);
  expect(retry).toHaveBeenLastCalledWith('workout',{startMs:100000,endMs:115000,cleanupAbandonedScan:false});
  expect(screen.getByText(/partial/i)).toBeTruthy();
 });
});
