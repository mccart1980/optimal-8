import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {createNativeStorage} from './native-storage.js';
import App from './App.jsx';
import {answerAge} from './test-age.js';
const storage=window.storage;
afterEach(()=>{cleanup();window.storage=storage;vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear();});
function start(){
 vi.stubEnv('MODE','native');vi.stubEnv('DEV',true);vi.stubEnv('VITE_FIGHTER_ADAPTIVE_CANDIDATE','true');vi.stubEnv('VITE_FIGHTER_YOUTH_PATHWAY','true');
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2027,0,1,12));
 let disk={};const boot=()=>{window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);};
 boot();return {boot,disk};
}
it('age first, optional readable privacy and terms before adult profile or import without recording consent; text size persists',async()=>{
 const {boot,disk}=start();
 await screen.findByTestId('age-gate');expect(screen.queryByTestId('welcome-information')).toBeNull();await answerAge(30);
 const shell=await screen.findByTestId('welcome');expect(shell).not.toHaveClass('fade');expect(shell.style.position).toBe('fixed');let welcome=within(shell);expect(welcome.getByRole('button',{name:'CONTINUE'})).toBeEnabled();
 const info=within(welcome.getByTestId('welcome-information'));expect(info.getByText(/Health and wearable access is optional/)).toBeTruthy();
 expect(info.queryByRole('checkbox')).toBeNull();expect(welcome.getByLabelText('Age (years)')).toHaveValue(30);expect(welcome.queryByRole('button',{name:'GET STARTED'})).toBeNull();
 await waitFor(()=>expect(JSON.parse(disk['o8s-settings']).ageGiven).toBe(30));const before=structuredClone(disk);
 const privacy=info.getByRole('button',{name:'Privacy',exact:true});expect(privacy).toHaveAttribute('aria-expanded','false');
 fireEvent.click(privacy);expect(privacy).toHaveAttribute('aria-expanded','true');const privacyPanel=within(info.getByRole('region',{name:'Privacy information'}));
 expect(privacyPanel.getByTestId('native-privacy-panel')).toHaveTextContent(/Viewing your Apple Health readings is optional and read-only/);
 expect(privacyPanel.getByTestId('native-privacy-panel')).toHaveTextContent(/save a completed, linked Apple Watch workout to Apple Fitness/);
 expect(privacyPanel.getByTestId('native-privacy-panel')).toHaveTextContent(/No account service is connected/);
 const terms=info.getByRole('button',{name:'Terms & Conditions',exact:true});fireEvent.click(terms);
 expect(privacy).toHaveAttribute('aria-expanded','false');expect(terms).toHaveAttribute('aria-expanded','true');expect(info.queryByTestId('native-privacy-panel')).toBeNull();
 expect(info.getByTestId('terms-page')).toHaveTextContent(/This is a test version/);expect(info.getByTestId('terms-page')).toHaveTextContent(/isn’t medical advice/);
 fireEvent.click(terms);expect(terms).toHaveAttribute('aria-expanded','false');expect(info.queryByTestId('terms-page')).toBeNull();
 expect(disk).toEqual(before);
 fireEvent.change(info.getByLabelText('Welcome text size'),{target:{value:'xl'}});
 await waitFor(()=>expect(JSON.parse(disk['o8s-settings']).textSize).toBe('xl'));expect(document.querySelector('.o8-root').style.getPropertyValue('--o8-zoom')).toBe('1.32');
 cleanup();boot();welcome=within(await screen.findByTestId('welcome'));expect(welcome.getByLabelText('Welcome text size')).toHaveValue('xl');expect(welcome.getByRole('button',{name:'CONTINUE'})).toBeEnabled();
 expect(welcome.getByLabelText('Age (years)')).toBeTruthy();expect(document.querySelector('.o8-root').style.getPropertyValue('--o8-zoom')).toBe('1.32');
});
it('the under-18 route does not pass through the adult first-opening privacy or profile screens',async()=>{
 start();await screen.findByTestId('age-gate');await answerAge(16);await screen.findByTestId('youth-shell');
 expect(screen.queryByTestId('welcome')).toBeNull();expect(screen.queryByTestId('welcome-information')).toBeNull();expect(screen.queryByRole('button',{name:'GET STARTED'})).toBeNull();
});
