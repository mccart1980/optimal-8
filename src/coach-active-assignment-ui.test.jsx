import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {ActiveAssignmentChoice} from './coach-active-assignment-ui.jsx';
afterEach(cleanup);
it('requires explicit athlete date and confirmation before selecting one accepted coach plan',async()=>{
 const onChoose=vi.fn(async()=>({assignment:'a'}));const a={id:'a',effective:'2026-12-28',plan:{title:'Strength'}};
 render(<ActiveAssignmentChoice assignment={a} today="2026-12-27" choices={[]} onChoose={onChoose}/>);
 fireEvent.click(screen.getByRole('button',{name:'CHOOSE AS ACTIVE PROGRAMME'}));
 expect(screen.getByRole('button',{name:'CONFIRM ACTIVE PROGRAMME'})).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Use from date'),{target:{value:'2027-01-04'}});
 fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'CONFIRM ACTIVE PROGRAMME'}));
 await waitFor(()=>expect(onChoose).toHaveBeenCalledWith({assignment:'a',effective:'2027-01-04',confirmed:true}));
 await waitFor(()=>expect(screen.queryByRole('button',{name:'CONFIRM ACTIVE PROGRAMME'})).toBeNull());
});
