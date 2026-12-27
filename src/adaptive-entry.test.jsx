import React from 'react';
import {describe,it,expect,vi,afterEach,beforeEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import App from './App.jsx';
import {visibleTabs} from './revised-test-navigation.jsx';
beforeEach(()=>{localStorage.clear();localStorage.setItem('o8s-migrated','true');localStorage.setItem('o8s-settings',JSON.stringify({start:'2026-12-28',macroBase:1,iron:false,sound:false,autoRest:true}));});
afterEach(()=>{cleanup();vi.unstubAllEnvs();localStorage.clear();});
async function openSettings(){render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(screen.getByRole('button',{name:'Settings'}));}
describe('adaptive preview entry point',()=>{
 it('is hidden unless the explicit development flag is enabled',async()=>{vi.stubEnv('VITE_FIGHTER_ADAPTIVE_DEV','false');await openSettings();expect(screen.queryByRole('button',{name:/ADAPTIVE TRAINING PREVIEW/})).toBeNull();});
 it('opens the genuine settings route and renders synthetic workouts without changing the current settings',async()=>{
  vi.stubEnv('DEV',true);vi.stubEnv('VITE_FIGHTER_ADAPTIVE_DEV','true');await openSettings();const before=localStorage.getItem('o8s-settings');
  fireEvent.click(screen.getByRole('button',{name:/ADAPTIVE TRAINING PREVIEW/}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'PREVIEW MY WEEK'})).not.toBeDisabled());fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY WEEK'}));
  expect(await screen.findByRole('region',{name:'Generated 12-week training plan'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'USE THIS PLAN IN FICTIONAL TEST'}));
  expect(await screen.findByRole('region',{name:'Fictional active programme'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'ALL SETTINGS'}));
  expect(screen.queryByRole('region',{name:'Generated 12-week training plan'})).toBeNull();
  expect(localStorage.getItem('o8s-settings')).toBe(before);
  expect(localStorage.getItem('optimal-fighter-dev-adaptive-v1')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:/ADAPTIVE TRAINING PREVIEW/}));
  expect(await screen.findByRole('region',{name:'Fictional active programme'})).toBeTruthy();
 });
});
