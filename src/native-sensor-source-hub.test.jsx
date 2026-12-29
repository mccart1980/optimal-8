import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {NativeSensorSourceHub} from './native-sensor-source-hub.jsx';
import {createNativeStorage} from './native-storage.js';
import {SENSOR_SOURCE_PREFERENCE_KEY} from './native-sensor-source-preference.js';
afterEach(cleanup);
const Strap=p=><div>strap panel {p.workoutId} {p.workoutPhase}</div>,Watch=p=><div>watch panel {p.workoutId} {p.workoutPhase}</div>,Motion=()=><div>motion-only trial</div>;
function setup({initial={workout:'none',morning:'chest-strap'},prepare=vi.fn(async()=>{}),...extra}={}){const disk={[SENSOR_SOURCE_PREFERENCE_KEY]:JSON.stringify(initial)};const storage=createNativeStorage({async write({values}){Object.assign(disk,values)}},disk);render(<NativeSensorSourceHub storage={storage} prepareSource={prepare} workoutId="actual-session" workoutPhase="started" strapPanel={Strap} watchPanel={Watch} motionPanel={Motion} {...extra}/>);return {storage,disk,prepare};}
describe('native wearable source entry',()=>{
 it('only mounts explicitly selected source and preserves independent morning source',async()=>{const {disk,prepare}=setup();const choice=screen.getByRole('combobox');await waitFor(()=>expect(choice).not.toBeDisabled());expect(screen.queryByText(/strap panel/)).toBeNull();fireEvent.change(choice,{target:{value:'apple-watch'}});await screen.findByText('watch panel actual-session started');expect(screen.queryByText(/strap panel/)).toBeNull();expect(prepare).toHaveBeenCalledWith({kind:'workout',from:'none',to:'apple-watch'});expect(JSON.parse(disk[SENSOR_SOURCE_PREFERENCE_KEY])).toEqual({morning:'chest-strap',workout:'apple-watch'});});
 it('keeps old source visible if switch is refused',async()=>{setup({initial:{workout:'chest-strap'},prepare:vi.fn(async()=>{throw Error('Save capture first.')})});await screen.findByText('strap panel actual-session started');fireEvent.change(screen.getByRole('combobox'),{target:{value:'apple-watch'}});await screen.findByRole('alert');expect(screen.getByText('strap panel actual-session started')).toBeInTheDocument();expect(screen.queryByText(/watch panel/)).toBeNull();});
 it('allows motion-only with strap and no second HR source',async()=>{setup({initial:{workout:'chest-strap'}});await screen.findByText('strap panel actual-session started');fireEvent.click(screen.getByRole('button',{name:'CAMERA-FREE WRIST-MOTION TEST'}));expect(screen.getByText('motion-only trial')).toBeInTheDocument();expect(screen.queryByText(/watch panel/)).toBeNull();});
 it('passes closed workout phase to adapter',async()=>{setup({initial:{workout:'apple-watch'},workoutPhase:'closed'});await screen.findByText('watch panel actual-session closed');expect(screen.getByText(/Only the started workout/)).toBeInTheDocument();});
});
