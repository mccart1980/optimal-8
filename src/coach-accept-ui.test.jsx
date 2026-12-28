import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {AcceptProposal} from './coach-accept-ui.jsx';
afterEach(cleanup);
const plan=(equipment,ids)=>({title:'Fictional programme',manifest:{equipment,weeks:[{sessions:[{blocks:ids.map(id=>({id}))}]}]}});

it('a programme that relies on the athlete’s abilities cannot be accepted until the athlete ticks each one',()=>{
 const onAccept=vi.fn();
 render(<AcceptProposal assignment={{id:'a1',plan:plan(['pullup','pullup-ready','barbell','rack','barbell-technique-ready'],['pullup','back-squat'])}} onAccept={onAccept}/>);
 const accept=screen.getByRole('button',{name:'ACCEPT ASSIGNMENT'});
 expect(accept.disabled).toBe(true);
 expect(screen.getByText(/Your coach cannot confirm that for you/)).toBeTruthy();
 expect(screen.getByText(/do not accept\. Decline this proposal/)).toBeTruthy();
 fireEvent.click(screen.getByRole('checkbox',{name:'I can already perform 6 controlled, pain-free pull-ups'}));
 expect(accept.disabled).toBe(true);fireEvent.click(accept);expect(onAccept).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('checkbox',{name:/A qualified coach has shown me safe barbell setup/}));
 expect(accept.disabled).toBe(false);
 fireEvent.click(accept);
 expect(onAccept).toHaveBeenCalledWith(['pullup-ready','barbell-technique-ready']);
});

it('un-ticking locks it again, and a programme with nothing to confirm accepts exactly as before',()=>{
 const onAccept=vi.fn(),view=render(<AcceptProposal assignment={{id:'a1',plan:plan(['pullup','pullup-ready'],['pullup'])}} onAccept={onAccept}/>);
 const box=screen.getByRole('checkbox',{name:'I can already perform 6 controlled, pain-free pull-ups'});
 fireEvent.click(box);expect(screen.getByRole('button',{name:'ACCEPT ASSIGNMENT'}).disabled).toBe(false);
 fireEvent.click(box);expect(screen.getByRole('button',{name:'ACCEPT ASSIGNMENT'}).disabled).toBe(true);
 view.unmount();
 // Ticked by the coach but not used by any exercise: nothing to confirm.
 render(<AcceptProposal assignment={{id:'a2',plan:plan(['dumbbells','pullup','pullup-ready'],['goblet'])}} onAccept={onAccept}/>);
 expect(screen.queryByRole('checkbox')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'ACCEPT ASSIGNMENT'}));
 expect(onAccept).toHaveBeenCalledTimes(1);expect(onAccept.mock.calls[0]).toEqual([]);
});
