import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,cleanup,screen,fireEvent,within,waitFor} from '@testing-library/react';
import {AdaptivePreviewPanel} from './adaptive-preview-ui.jsx';
afterEach(cleanup);
it('shows the next incomplete exercise immediately, opens its logging controls, and advances only after actual completed sets',async()=>{
 render(<AdaptivePreviewPanel startDate="2026-12-28"/>);
 fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY WEEK'}));
 fireEvent.click(screen.getByRole('button',{name:'USE THIS PLAN IN FICTIONAL TEST'}));
 fireEvent.click(within(await screen.findByRole('region',{name:'Fictional active programme'})).getAllByRole('button')[0]);
 fireEvent.change(screen.getByLabelText('Simulated readiness'),{target:{value:'G'}});
 fireEvent.click(screen.getByRole('checkbox',{name:/Simulate clearance/}));
 fireEvent.click(screen.getByRole('button',{name:'START TEST WORKOUT'}));
 const next=await screen.findByRole('complementary',{name:'Workout next action'});
 expect(next.textContent).toMatch(/0 of \d+ exercises logged/);
 const firstName=within(next).getByText(/Next:/).textContent;
 const nextButton=within(next).getByRole('button',{name:'OPEN NEXT EXERCISE'});
 nextButton.focus();fireEvent.click(nextButton);
 expect(document.activeElement).toBe(screen.getByRole('heading',{name:firstName.replace(/^Next: /,'')}));
 const rows=screen.getAllByRole('group',{name:/Set \d/});
 for(const row of rows){
  fireEvent.change(within(row).getByLabelText(/weight kg/),{target:{value:'20'}});
  fireEvent.change(within(row).getByLabelText(/Reps$/),{target:{value:'8'}});
  fireEvent.change(within(row).getByLabelText(/RIR/),{target:{value:'3'}});
  fireEvent.click(within(row).getByRole('button',{name:'LOG SET'}));
  await within(row).findByRole('button',{name:'UPDATE LOGGED SET'});
 }
 await waitFor(()=>expect(next.textContent).toMatch(/1 of \d+ exercises logged/));
 const secondName=within(next).getByText(/Next:/).textContent;expect(secondName).not.toBe(firstName);nextButton.focus();fireEvent.click(nextButton);expect(document.activeElement).toBe(screen.getByRole('heading',{name:secondName.replace(/^Next: /,'')}));
 const firstArticle=screen.getByRole('heading',{name:firstName.replace(/^Next: /,'')}).closest('article');fireEvent.click(within(firstArticle).getByRole('button',{name:/LOG \d+ SETS/}));
 fireEvent.click(within(firstArticle).getAllByRole('button',{name:'UNDO THIS SET'})[0]);
 await waitFor(()=>expect(next.textContent).toMatch(/0 of \d+ exercises logged/));
 expect(within(next).getByText(/Next:/).textContent).toBe(firstName);
 nextButton.focus();fireEvent.click(nextButton);expect(document.activeElement).toBe(screen.getByRole('heading',{name:firstName.replace(/^Next: /,'')}));
});
