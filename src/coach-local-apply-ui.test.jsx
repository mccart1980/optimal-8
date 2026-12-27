import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {CoachLocalApply} from './coach-local-apply-ui.jsx';
afterEach(cleanup);
it('requires a separately selected date and local confirmation to apply an accepted programme',async()=>{
 const assignment={id:'a',plan:{title:'Fictional strength',manifest:{}}},onApply=vi.fn(async()=>({status:'local-programme-saved'}));
 render(<CoachLocalApply assignment={assignment} choices={[{assignment:'a',effective:'2026-12-31'}]} today="2026-12-30" onApply={onApply}/>);
 fireEvent.click(screen.getByRole('button',{name:'APPLY SELECTED PLAN TO PHONE'}));expect(screen.getByRole('button',{name:'CONFIRM LOCAL PROGRAMME'})).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'CONFIRM LOCAL PROGRAMME'}));
 await waitFor(()=>expect(onApply).toHaveBeenCalledWith({assignment:'a',effective:'2026-12-31',confirmed:true}));
});
