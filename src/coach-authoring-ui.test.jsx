import React from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {CoachAuthoring} from './coach-authoring-ui.jsx';
afterEach(cleanup);
it('names each gym duration and combat selector independently of the option text',()=>{
 render(<CoachAuthoring controller={{}} team="t" athlete="a" label="Fictional athlete" busy={false}/>);
 fireEvent.click(screen.getByRole('button',{name:'DESIGN PERSONALISED PROGRAMME'}));
 for(const [day,duration] of [['Monday','45'],['Thursday','90']]){
  fireEvent.click(screen.getByRole('checkbox',{name:day+' gym visit'}));
  const select=screen.getByRole('combobox',{name:day+' time',exact:true});
  fireEvent.change(select,{target:{value:duration}});expect(select.value).toBe(duration);
 }
 const exp=screen.getByRole('combobox',{name:'Athlete experience',exact:true});fireEvent.change(exp,{target:{value:'experienced'}});expect(screen.getByText('Selected experience: Experienced athlete')).toBeTruthy();
 const priority=screen.getByRole('combobox',{name:'Athlete priority',exact:true});fireEvent.change(priority,{target:{value:'power'}});expect(screen.getByText('Selected priority: Explosive power')).toBeTruthy();
 fireEvent.change(screen.getByRole('combobox',{name:'Tuesday combat workload',exact:true}),{target:{value:'hard'}});
 const combat=screen.getByRole('combobox',{name:'Tuesday combat minutes',exact:true});
 fireEvent.change(combat,{target:{value:'60'}});expect(combat.value).toBe('60');
 expect(screen.getByRole('combobox',{name:'Monday time',exact:true}).value).toBe('45');
 expect(screen.getByRole('combobox',{name:'Thursday time',exact:true}).value).toBe('90');
});
