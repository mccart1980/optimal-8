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

it('future amendment uses only the reviewed start date but remains current through original programme end',()=>{
 const a={id:'new',effective:'2027-01-07',plan:{title:'Revised strength',effective:'2027-01-04',manifest:{coachAmendment:{from:'2027-01-07'}}}},onChoose=vi.fn();
 const {rerender}=render(<ActiveAssignmentChoice assignment={a} today="2027-01-04" choices={[]} onChoose={onChoose}/>);
 fireEvent.click(screen.getByRole('button',{name:'CHOOSE AS ACTIVE PROGRAMME'}));
 expect(screen.getByLabelText('Use from date')).toHaveAttribute('min','2027-01-07');expect(screen.getByLabelText('Use from date')).toHaveAttribute('max','2027-01-07');
 fireEvent.click(screen.getByRole('button',{name:'CLOSE SELECTION'}));
 rerender(<ActiveAssignmentChoice assignment={a} today="2027-01-09" choices={[{assignment:'new',effective:'2027-01-07'}]} onChoose={onChoose}/>);
 expect(screen.getByText('Selected programme for today.')).toBeTruthy();expect(screen.queryByText('This programme has ended.')).toBeNull();expect(screen.queryByRole('button',{name:'CHOOSE AS ACTIVE PROGRAMME'})).toBeNull();
 rerender(<ActiveAssignmentChoice assignment={a} today="2027-01-09" choices={[]} onChoose={onChoose}/>);
 expect(screen.getByText(/proposed selection date has passed/)).toBeTruthy();expect(onChoose).not.toHaveBeenCalled();
 rerender(<ActiveAssignmentChoice assignment={a} today="2027-04-01" choices={[{assignment:'new',effective:'2027-01-07'}]} onChoose={onChoose}/>);
 expect(screen.getByText('This programme has ended.')).toBeTruthy();
});
