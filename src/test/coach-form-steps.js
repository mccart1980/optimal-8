// Walks the stepped coach programme form the way a person does. A closed step
// is out of reach on a phone, so these helpers refuse to touch anything inside
// one: a test that forgets to open a step fails here, whatever the test
// library itself would allow.
import {fireEvent} from '@testing-library/react';

const closed=el=>el.closest('[inert]');
export const reachable=el=>{if(closed(el))throw Error('That control is inside a closed step. Open the step first.');return el;};
export function coachFormSteps(pane){
 const head=title=>pane.getByRole('button',{name:new RegExp('^Step \\d of 6 · '+title)});
 return {
  // Opens a step by its heading (does nothing if it is already open).
  open:title=>{const h=head(title);if(h.getAttribute('aria-expanded')!=='true')fireEvent.click(h);if(head(title).getAttribute('aria-expanded')!=='true')throw Error('Step did not open: '+title);},
  // Presses the "next step" button at the foot of the open step.
  next:title=>{fireEvent.click(reachable(pane.getByRole('button',{name:'Next step: '+title})));if(head(title).getAttribute('aria-expanded')!=='true')throw Error('Next did not open: '+title);},
  tick:name=>fireEvent.click(reachable(pane.getByRole('checkbox',{name}))),
  set:(name,value)=>fireEvent.change(reachable(pane.getByLabelText(name)),{target:{value}}),
  press:name=>fireEvent.click(reachable(pane.getByRole('button',{name}))),
  box:name=>reachable(pane.getByRole('checkbox',{name})),
  field:name=>reachable(pane.getByLabelText(name)),
  summary:title=>head(title).textContent
 };
}
