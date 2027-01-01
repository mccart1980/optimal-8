import {describe,it,expect} from 'vitest';
import {nextMeal,LAST_MEAL,MEAL_MOST,MEALS,GAP} from './food.js';

/* THE NEXT MEAL, HELD TO THE CLOCK (owner's brief, 1 January 2027, 20:06, item 3; Claude). Invented food logs.
   On the flexible programme the card no longer says four meals are still to come at nine in the evening, and no one
   meal is asked to carry more than one and a half even shares of the day. Without `byClock` (the fixed programme)
   every answer is as it was. */
const e=(at,kcal=600,p=35)=>({id:'e'+at,at,text:'meal',kcal,p,c:70,f:15});
const day={kcal:2800,p:144,c:394,f:72};
const leftAfter=entries=>entries.reduce((a,x)=>({kcal:a.kcal-x.kcal,p:a.p-x.p,c:a.c-x.c,f:a.f-x.f}),{...day});
const ask=(entries,now,on=true)=>nextMeal({entries,now,left:leftAfter(entries),...(on?{byClock:true,day}:{})});

describe('The next meal, held to the clock',()=>{
 it('one meal logged and nine in the evening: the next meal is the last one, not one of four',()=>{
  const entries=[e(12*60)];
  expect(ask(entries,21*60,false).toCome).toBe(4);
  expect(ask(entries,21*60).toCome).toBe(1);
 });
 it('through the day it counts only the meals that fit, one every three hours, before half past ten',()=>{
  const entries=[e(7*60)];
  expect([10,12,13,15,16.5,18,19.5,20,21,22,23].map(h=>ask(entries,h*60).toCome)).toEqual([4,4,4,3,3,2,2,1,1,1,1]);
  expect(LAST_MEAL).toBe(22*60+30);expect(GAP).toBe(180);expect(MEALS).toBe(5);
 });
 it('it never counts more than the day has left either way, and never fewer than one',()=>{
  expect(ask([e(7*60),e(10*60),e(13*60),e(16*60)],16.5*60).toCome).toBe(1);
  expect(ask([e(7*60),e(10*60),e(13*60),e(16*60),e(19*60)],19.5*60).toCome).toBe(1);
  expect(ask([e(6*60)],6.5*60).toCome).toBe(4);
 });
 it('before the next meal is due, the count runs from when it is due',()=>{
  expect(ask([e(19*60)],19.5*60)).toMatchObject({at:22*60,now:false,toCome:1});
  expect(ask([e(17*60)],17.5*60)).toMatchObject({at:20*60,toCome:1});
  expect(ask([e(16*60)],16.5*60)).toMatchObject({at:19*60,toCome:2});
 });
 it('no one meal is asked to carry more than one and a half even shares of the day, and it says when that limit was used',()=>{
  const late=ask([e(12*60)],21*60),most=k=>Math.round(day[k]/MEALS*MEAL_MOST);
  expect(late.aim).toEqual({kcal:most('kcal'),p:most('p'),c:most('c'),f:most('f')});
  expect(late.aim).toEqual({kcal:840,p:43,c:118,f:22});
  expect(late.capped).toBe(true);
  expect(late.aim.p/80).toBeLessThanOrEqual(0.55);
  const fine=ask([e(7*60),e(10*60),e(13*60),e(16*60)],19*60);
  expect(fine.capped).toBe(false);expect(fine.aim.kcal).toBe(400);
 });
 it('an ordinary day is shared out exactly as before',()=>{
  for(const [entries,now] of [[[e(7*60)],8*60],[[e(7*60),e(10*60)],11*60],[[e(7*60),e(10*60),e(13*60)],14*60]]){
   const a=ask(entries,now),b=ask(entries,now,false);
   expect(a.toCome).toBe(b.toCome);expect(a.aim).toEqual(b.aim);expect(a.capped).toBe(false);expect(a.at).toBe(b.at);
  }
 });
 it('without the clock, and with nothing logged, every answer is as it was',()=>{
  expect(nextMeal({entries:[],now:21*60,left:day,byClock:true,day})).toEqual({first:true,meals:0});
  const old=nextMeal({entries:[e(12*60)],now:21*60,left:leftAfter([e(12*60)])});
  expect(old).toMatchObject({toCome:4,capped:false,aim:{kcal:550,p:27}});
  expect(nextMeal({entries:[e(12*60)],now:null,left:leftAfter([e(12*60)]),byClock:true,day}).toCome).toBe(4);
 });
});
