import React,{useState} from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {HealthScreenPanel} from './adaptive-health-screen-ui.jsx';
afterEach(cleanup);
it('offers an honest advice follow-up without changing a positive answer to no',async()=>{
 const onSave=vi.fn(async()=>{}),onPending=vi.fn(),today='2026-12-28';
 const concern={date:today,status:'review-needed'};
 const {rerender}=render(<HealthScreenPanel screen={concern} today={today} onSave={onSave} onPending={onPending}/>);
 expect(screen.getByText(/A concern was reported/)).toBeTruthy();
 const submit=screen.getByRole('button',{name:'RECORD PROFESSIONAL ADVICE'});
 expect(submit).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Date of professional advice'),{target:{value:'2026-12-29'}});
 fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.click(submit);
 await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent(/Confirm recent professional advice/));
 expect(onSave).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('Date of professional advice'),{target:{value:'2026-12-27'}});
 fireEvent.click(submit);
 const advised={date:today,status:'advice-reported',adviceDate:'2026-12-27'};
 await waitFor(()=>expect(onSave).toHaveBeenCalledWith(advised));
 rerender(<HealthScreenPanel screen={advised} today={today} onSave={onSave} onPending={onPending}/>);
 expect(screen.getByText(/not verified clearance/)).toBeTruthy();
 expect(screen.queryByRole('button',{name:'RECORD PROFESSIONAL ADVICE'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'REVIEW HEALTH CHECK'}));
 expect(onPending).toHaveBeenCalledWith(true);
 for(let i=1;i<=5;i++)fireEvent.change(screen.getByLabelText('Health question '+i),{target:{value:i===2?'yes':'no'}});
 fireEvent.click(screen.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK'}));
 await waitFor(()=>expect(onSave).toHaveBeenLastCalledWith(concern));
});

it('moves keyboard focus to the saved health outcome without changing the safety result',async()=>{
 const today='2026-12-28';function Fixture(){const [saved,setSaved]=useState(null);return <HealthScreenPanel screen={saved} today={today} onSave={async s=>setSaved(s)}/>;}
 render(<Fixture/>);for(let i=1;i<=5;i++)fireEvent.change(screen.getByLabelText('Health question '+i),{target:{value:'no'}});
 fireEvent.click(screen.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK'}));
 await waitFor(()=>expect(screen.getByRole('status')).toHaveFocus());expect(screen.getByRole('status')).toHaveTextContent(/No concerns reported/);
});
