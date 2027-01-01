import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {FoodToday} from './food-ui.jsx';
import {ownMeals,ownRecent} from './food-own-meals.js';
afterEach(cleanup);
/* YOUR OWN FOOD, ONE TAP EACH, ON THE SCREEN (adult food logging, Claude). Invented food log. On the flexible
   programme the food page offers this athlete's own foods and meals and nothing put there by the app; the fixed
   programme's page is as it was. The rules are tested in food-own-meals.test.js. */
const e=(text,at,kcal,p,c,f)=>({id:'e'+text+at,at,text,kcal,p,c,f,items:[{n:text,a:'1',kcal,p,c,f}]});
const today='2027-01-10';
const days={'2027-01-09':[e('porridge',430,340,11,54,8),e('Toast',450,100,3,18,1),e('tuna bagel',750,420,30,50,9)],'2027-01-08':[e('Porridge',420,330,10,53,8),e('toast',440,105,3,19,1)]};
const bud={type:'gym',t:null,mode:'physique',adj:0,step:null,planDay:null,surplus:false};
const page=(extra={})=>{const set=vi.fn();render(<FoodToday fighter bud={bud} entries={[]} setEntries={set} mine={[]} setMine={()=>{}} cook={{}} now={13*60} usual={{}} {...extra}/>);return set;};
const own=(d=days)=>({own:true,meals:ownMeals(d,today),recent:ownRecent(d,today)});

it('the quick buttons are what this athlete logged last, and nothing the app chose',()=>{
 page(own());
 for(const name of ['tuna bagel','Toast','porridge'])expect(screen.getByRole('button',{name})).toBeTruthy();
 expect(screen.queryByRole('button',{name:'UFIT bottle'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Half a bottle'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Banana'})).toBeNull();
});
it('a quick chip repeats exactly its saved numerical entry, with a new ID/time, not a current catalogue calculation',()=>{
 const prior={...e('porridge',430,123.4,7.1,16.2,3.3),items:[{n:'stored breakfast',a:'99 g',kcal:123.4,p:7.1,c:16.2,f:3.3}]};
 const history={'2027-01-09':[prior]},before=JSON.stringify(history),target={kcal:2800,p:160,c:350,f:80},targetBefore=JSON.stringify(target);
 const old=e('a sandwich',420,400,20,50,10);
 const set=page({...own(history),bud:{...bud,t:target},entries:[old],mine:[],cook:{changed:true},now:13*60});
 fireEvent.click(screen.getByRole('button',{name:'porridge'}));
 expect(screen.queryByTestId('food-text')).toBeNull();
 expect(set).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:/^ADD · 123 KCAL$/}));
 expect(set).toHaveBeenCalledTimes(1);
 const [saved,extra]=set.mock.calls[0];
 expect(saved[0]).toEqual(old);expect(saved[1]).toMatchObject({text:prior.text,at:13*60,kcal:prior.kcal,p:prior.p,c:prior.c,f:prior.f,items:prior.items});
 expect(saved[1].id).not.toBe(prior.id);expect(extra).toBeNull();
 expect(JSON.stringify(history)).toBe(before);expect(JSON.stringify(target)).toBe(targetBefore);
});
it('Eaten before lists this athlete’s own meals, and one tap then ADD logs the same numbers again',()=>{
 const set=page(own());
 expect(screen.queryByText('Your meals, one tap each')).toBeNull();
 fireEvent.click(screen.getByText('Eaten before, one tap each'));
 const list=within(screen.getByTestId('meal-list')),whole=ownMeals(days,today).find(m=>m.parts===2);
 expect(whole).toMatchObject({n:'porridge, Toast',kcal:440,times:2});
 fireEvent.click(list.getByText('porridge, Toast'));
 fireEvent.click(screen.getByRole('button',{name:/^ADD · 440 KCAL$/}));
 expect(set).toHaveBeenCalledTimes(1);
 const saved=set.mock.calls[0][0];
 expect(saved).toHaveLength(1);
 expect(saved[0]).toMatchObject({text:'porridge, Toast',kcal:whole.kcal,p:whole.p,c:whole.c,f:whole.f,at:13*60});
});
it('with nothing logged yet it says so, and offers nothing',()=>{
 page(own({}));
 fireEvent.click(screen.getByText('Eaten before, one tap each'));
 expect(within(screen.getByTestId('meal-list')).getByText('Nothing here yet. What you log shows here, ready to use again.')).toBeTruthy();
 expect(within(screen.getByTestId('meal-list')).queryAllByRole('button')).toHaveLength(0);
 expect(screen.queryByRole('button',{name:'UFIT bottle'})).toBeNull();
});
it('the fixed programme’s page is as it was',()=>{
 const set=page({meals:[{id:'porridge',slot:'breakfast',n:'Porridge',kcal:500,p:30,c:70,f:10}],recent:['tuna bagel']});
 expect(screen.getByText('Your meals, one tap each')).toBeTruthy();
 expect(screen.queryByText('Eaten before, one tap each')).toBeNull();
 for(const name of ['UFIT bottle','Half a bottle','Banana','tuna bagel'])expect(screen.getByRole('button',{name})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'tuna bagel'}));
 expect(screen.getByTestId('food-text').value).toBe('tuna bagel');expect(set).not.toHaveBeenCalled();
});
it('a named drink is suggested on the fixed programme only, never on the flexible one',()=>{
 const t={kcal:2800,p:160,c:350,f:80},eatenToday=[e('porridge',12*60,340,11,54,8)];
 page({...own(),bud:{...bud,t},entries:eatenToday,now:21*60});
 expect(screen.getByTestId('next-meal').textContent).not.toMatch(/UFIT|bottle/i);
 cleanup();
 page({meals:[],recent:[],bud:{...bud,t},entries:eatenToday,now:21*60});
 expect(screen.getByTestId('next-meal').textContent).toMatch(/UFIT bottle is 50 g/);
});

it('an everyday word typed on the flexible programme does not find the fixed programme’s own packet',()=>{
 page(own());
 fireEvent.change(screen.getByTestId('food-text'),{target:{value:'protein shake'}});
 expect(document.body.textContent).not.toMatch(/UFIT/);
 cleanup();
 page({meals:[],recent:[]});
 fireEvent.change(screen.getByTestId('food-text'),{target:{value:'protein shake'}});
 expect(screen.getByTestId('food-preview').textContent).toMatch(/UFIT 50g bottle/);
});
it('at nine in the evening the flexible programme says the next meal is the last one; the fixed programme is as it was',()=>{
 const t={kcal:2800,p:144,c:394,f:72},eatenToday=[e('porridge',12*60,600,35,70,15)];
 page({...own(),bud:{...bud,t},entries:eatenToday,now:21*60});
 expect(screen.getByTestId('next-aim').textContent).toBe('Aim for about 43 g protein and 840 kcal — the last one.');
 expect(screen.getByTestId('next-capped').textContent).toBe('That is the most the app asks of one meal. It leaves today under your target.');
 cleanup();
 page({meals:[],recent:[],bud:{...bud,t},entries:eatenToday,now:21*60});
 expect(screen.getByTestId('next-aim').textContent).toBe('Aim for about 27 g protein and 550 kcal — 4 meals to come.');
 expect(screen.queryByTestId('next-capped')).toBeNull();
});
