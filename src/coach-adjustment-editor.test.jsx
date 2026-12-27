import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {CoachAdjustmentEditor} from './coach-adjustment-editor.jsx';
import {createAdaptivePrescription} from './adaptive-prescription-core.js';
afterEach(cleanup);
it('chooses one specific dated workout change and waits for a new reviewed draft',()=>{
 const plan=createAdaptivePrescription({id:'coach-test',version:1,start:'2026-12-28',age:30,days:['mon','thu'],minutes:90,priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','barbell','rack','space'],combat:{}});
 const onEdits=vi.fn();render(<CoachAdjustmentEditor plan={plan} onEdits={onEdits}/>);
 expect(onEdits).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('Workout date to customise'),{target:{value:'2026-12-28'}});
 fireEvent.change(screen.getByLabelText('Exercise to customise'),{target:{value:'back-squat'}});
 fireEvent.change(screen.getByLabelText('Programme change'),{target:{value:'goblet'}});
 fireEvent.click(screen.getByRole('button',{name:'REVIEW CUSTOM CHANGE'}));
 expect(onEdits).toHaveBeenCalledWith([{date:'2026-12-28',exerciseId:'back-squat',replacement:'goblet'}]);
});
