import {describe,it,expect} from 'vitest';
import {ownRecent,ownMeals} from './food-own-meals.js';
import {suggest} from './food.js';

/* YOUR OWN FOOD, ONE TAP EACH (adult food logging, Claude, 1 January 2027). Invented food logs.
   The lists are read from the athlete's own log. These tests hold the boundaries: nothing the athlete did not log is
   ever offered, no number is changed, and reading changes nothing. */
const e=(text,at,kcal=400,p=20,c=50,f=10)=>({id:'e'+text+at,at,text,kcal,p,c,f,items:[{n:text,a:'1',kcal,p,c,f}]});
const today='2027-01-10';
const log={
 '2027-01-10':[e('Porridge',7*60,350,12,55,8),e('chicken and rice',13*60,650,50,70,15)],
 '2027-01-09':[e('porridge',7*60+10,340,11,54,8),e('Banana',7*60+30,100,1,25,0),e('tuna bagel',12*60+30,420,30,50,9)],
 '2027-01-08':[e('Porridge ',7*60,330,10,53,8),e('banana',7*60+20,105,1,26,0)],
 '2026-12-20':[e('omelette',8*60,300,20,2,22)],
 '2026-12-01':[e('long ago stew',18*60,700,40,60,30)],
 '2027-01-11':[e('tomorrow cake',15*60,500,5,70,20)],
};
const frozen=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(frozen);Object.freeze(x);}return x;};

describe('The quick buttons: the last things this athlete logged',()=>{
 it('newest first, each thing once whatever its capitals or spaces, six at most',()=>{
  expect(ownRecent(log,today).map(x=>x.n)).toEqual(['chicken and rice','Porridge','tuna bagel','Banana']);
  const many=Object.fromEntries([[today,Array.from({length:9},(_,i)=>e('food '+i,600+i))]]);
  expect(ownRecent(many,today)).toHaveLength(6);
  expect(ownRecent(many,today)[0].n).toBe('food 8');
  expect(ownRecent(many,today,0)).toEqual([]);
 });
 it('only the last two weeks, and never a later date',()=>{
  const names=ownRecent({...log,'2026-12-27':[e('just outside',600)]},today,20).map(x=>x.n);
  expect(names).not.toContain('long ago stew');expect(names).not.toContain('tomorrow cake');expect(names).not.toContain('omelette');expect(names).not.toContain('just outside');
  expect(ownRecent({'2026-12-28':[e('on the edge',600)]},today).map(x=>x.n)).toEqual(['on the edge']);
  expect(ownRecent({'2026-12-27':[e('just outside',600)]},today)).toEqual([]);
 });
 it('returns a detached snapshot of the newest numerical entry, not the older food or a recipe',()=>{
  const copy=frozen(JSON.parse(JSON.stringify(log))),before=JSON.stringify(copy),p=ownRecent(copy,today).find(x=>x.n==='Porridge');
  expect(p).toMatchObject({n:'Porridge',kcal:350,p:12,c:55,f:8,snapshotItems:[{n:'Porridge',a:'1',kcal:350,p:12,c:55,f:8}]});
  p.snapshotItems[0].kcal=1;expect(JSON.stringify(copy)).toBe(before);
 });
 it('nothing logged, nothing offered',()=>{
  expect(ownRecent({},today)).toEqual([]);expect(ownRecent(undefined,today)).toEqual([]);expect(ownRecent(log,'not a date')).toEqual([]);
 });
});

describe('Eaten before: this athlete’s own meals, most often first',()=>{
 const meals=ownMeals(log,today),by=n=>meals.find(m=>m.n===n);
 it('the thing logged most often is first, with the numbers from the last time it was logged',()=>{
  expect(meals[0]).toMatchObject({n:'Porridge',times:3,kcal:350,p:12,c:55,f:8,slot:null,parts:1});
  expect(by('Banana')).toBe(meals.find(m=>m.id==='own:banana'));
  expect(meals.find(m=>m.id==='own:banana')).toMatchObject({n:'Banana',times:2,kcal:100});
 });
 it('things logged within the hour are also offered as one whole meal, numbers added up',()=>{
  const whole=meals.find(m=>m.id==='own:meal:banana + porridge');
  expect(whole).toMatchObject({times:2,parts:2,n:'porridge, Banana',kcal:440,p:12,c:79,f:8});
  expect(meals.some(m=>m.parts>1&&/chicken/.test(m.n))).toBe(false);
 });
 it('the same meal typed in another order is the same meal',()=>{
  const l={[today]:[e('b',600),e('a',610)],'2027-01-09':[e('a',600),e('b',630)]};
  expect(ownMeals(l,today).filter(m=>m.parts===2)).toHaveLength(1);
  expect(ownMeals(l,today).find(m=>m.parts===2).times).toBe(2);
 });
 it('four weeks back and no further, today included, never a later date',()=>{
  const names=meals.map(m=>m.n);
  expect(names).toContain('omelette');expect(names).toContain('chicken and rice');
  expect(names).not.toContain('long ago stew');expect(names).not.toContain('tomorrow cake');
  expect(ownMeals({'2026-12-14':[e('edge',600)]},today).map(m=>m.n)).toEqual(['edge']);
  expect(ownMeals({'2026-12-13':[e('outside',600)]},today)).toEqual([]);
 });
 it('only what this athlete logged is ever offered: an empty log offers nothing',()=>{
  expect(ownMeals({},today)).toEqual([]);expect(ownMeals(null,today)).toEqual([]);expect(ownMeals(log,undefined)).toEqual([]);
  const typed=new Set(Object.values(log).flat().map(x=>x.text.trim().toLowerCase()));
  for(const m of meals)for(const part of m.n.split(', '))expect(typed.has(part.toLowerCase()),part).toBe(true);
  expect([...ownRecent(log,today).map(m=>m.n),...meals.map(m=>m.n)].join(' ')).not.toMatch(/ufit|bottle/i);
 });
 it('a broken row is left out and breaks nothing',()=>{
  const bad={[today]:[e('good',600),{text:'no time',kcal:1,p:1,c:1,f:1},{at:600,text:'',kcal:1,p:1,c:1,f:1},{at:610,text:'not a number',kcal:NaN,p:1,c:1,f:1},{at:620,text:'negative',kcal:-5,p:1,c:1,f:1},null,'words'],'2027-01-09':'not a list','bad-date':[e('x',1)]};
  expect(ownMeals(bad,today).map(m=>m.n)).toEqual(['good']);
  expect(ownRecent(bad,today).map(x=>x.n)).toEqual(['good']);
 });
 it('every row has whole numbers to log and its own name; no more than the most asked for',()=>{
  for(const m of meals){expect([m.kcal,m.p,m.c,m.f].every(Number.isFinite),m.n).toBe(true);expect(typeof m.id).toBe('string');}
  expect(new Set(meals.map(m=>m.id)).size).toBe(meals.length);
  expect(ownMeals(log,today,{max:2})).toHaveLength(2);expect(ownMeals(log,today,{max:0})).toEqual([]);
  const many={[today]:Array.from({length:30},(_,i)=>e('item '+i,i*90))};
  expect(ownMeals(many,today)).toHaveLength(12);
 });
 it('reading the log changes nothing in it',()=>{
  const copy=frozen(JSON.parse(JSON.stringify(log))),before=JSON.stringify(copy);
  ownMeals(copy,today);ownRecent(copy,today);
  expect(JSON.stringify(copy)).toBe(before);
 });
 it('the next-meal ideas can only ever come from the same list',()=>{
  const ideas=suggest(meals,{kcal:500,p:30},{kcal:900,p:60,c:100,f:30},3);
  expect(ideas).toHaveLength(3);
  for(const x of ideas)expect(meals).toContain(x);
 });
});
