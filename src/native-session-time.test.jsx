import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup,fireEvent,waitFor,within} from '@testing-library/react';
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {visibleTabs} from './revised-test-navigation.jsx';
const saved=window.storage;
afterEach(()=>{cleanup();window.storage=saved;vi.useRealTimers();vi.unstubAllEnvs();});
it('does not display a made-up start for flexible native workouts and recomputes the schedule when chosen',async()=>{
 vi.stubEnv('MODE','native');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,21,15));
 const inputs={booked:false,spp:true};const disk={'o8s-migrated':'true','o8s-settings':JSON.stringify({start:'2026-12-21',v12:true,v16:true,welcome:false,sound:false,plans:[{from:'2026-12-21',made:'2026-12-21',inputs}],season:inputs})};
 window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'Train'}));const gym=document.querySelector('[data-page="GYM"]');const g=within(gym);const hero=g.getByTestId('session-hero');expect(hero).not.toHaveTextContent('03:30');expect(g.getByTestId('running-order')).toHaveTextContent('+0m');const time=g.getByLabelText('Planned session start');expect(time.value).toBe('');
 fireEvent.change(time,{target:{value:'18:15'}});await waitFor(()=>expect(g.getByTestId('session-hero')).toHaveTextContent('18:15'));expect(g.getByTestId('running-order')).toHaveTextContent('18:15');
 fireEvent.click(g.getByRole('button',{name:'TRAIN WHEN IT SUITS ME'}));expect(g.getByLabelText('Planned session start').value).toBe('');expect(g.getByTestId('running-order')).toHaveTextContent('+0m');
},30000);
