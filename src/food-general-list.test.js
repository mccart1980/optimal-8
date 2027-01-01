import {describe,it,expect} from 'vitest';
import {readEntry,near,others,rewrite,foodById,allFoods,myFood,FOODS} from './food.js';

/* THE GENERAL FOOD LIST (adult food logging on the flexible programme, Claude, 1 January 2027).
   The fixed programme keeps a few foods of its own at the head of the list: its packets and its batch. Their names
   win, so "porridge" is a sachet and "protein shake" is a named bottle. That is right for the fixed programme and
   wrong for anyone else. With `general` the list is read without them. These tests hold that, and that without
   `general` every answer is as it was. */
const OWN=FOODS.filter(f=>f.grp==='Yours'),ownIds=new Set(OWN.map(f=>f.id));
const ids=(text,opts)=>readEntry(text,opts).items.map(x=>x.unknown?'unknown':x.id);

describe('The general food list',()=>{
 it('the fixed programme’s own foods are the seven at the head of the list, and only those are left out',()=>{
  expect([...ownIds]).toEqual(['ufit','pouch','sachet','collagen','batchmince','batchpot','batch']);
  expect(allFoods([],true)).toHaveLength(FOODS.length-OWN.length);
  expect(allFoods([],true).some(f=>ownIds.has(f.id))).toBe(false);
  expect(allFoods([])).toHaveLength(FOODS.length);
  expect(allFoods([]).slice(0,OWN.length).map(f=>f.id)).toEqual([...ownIds]);
 });
 it('an everyday word no longer finds a packet that is not the athlete’s',()=>{
  for(const text of ['porridge','protein shake','a bottle','ufit bottle','rice pouch','the batch','collagen','batch mince'])
   for(const id of ids(text,{general:true}))expect(ownIds.has(id),text).toBe(false);
 });
 it('without it, every one of those reads as it always has',()=>{
  expect(ids('porridge',{})).toEqual(['sachet']);
  expect(ids('protein shake',{})).toEqual(['ufit']);
  expect(ids('rice pouch',{})).toEqual(['pouch']);
  expect(ids('the batch',{})).toEqual(['batch']);
  expect(readEntry('porridge',{}).total.kcal).toBe(138);
 });
 it('ordinary foods read the same both ways, to the same numbers',()=>{
  for(const text of ['200g chicken breast, 250g rice','2 eggs','100g oats','300g cooked pasta','a banana']){
   const a=readEntry(text,{}),b=readEntry(text,{general:true});
   expect(b.items.map(x=>x.id),text).toEqual(a.items.map(x=>x.id));
   expect(b.total,text).toEqual(a.total);expect(b.ok,text).toBe(a.ok);
  }
 });
 it('looking a food up, and the alternatives offered for one, leave them out too',()=>{
  expect(near('ufit',[],20).map(f=>f.id)).toContain('ufit');
  expect(near('ufit',[],20,true)).toEqual([]);
  expect(near('porridge',[],20).map(f=>f.id)).toContain('sachet');
  const general=near('porridge',[],20,true);
  expect(general.length).toBeGreaterThan(0);expect(general.some(f=>ownIds.has(f.id))).toBe(false);
  const rice=readEntry('250g rice',{general:true}).items[0],food=foodById(rice.id,[]);
  expect(others(food,rice.key,[],20,true).some(f=>ownIds.has(f.id))).toBe(false);
 });
 it('a food the athlete typed in from its own packet still wins',()=>{
  const mine=[myFood({name:'My club porridge',per:100,kcal:380,p:12,c:60,f:8})];
  expect(mine[0]).toBeTruthy();
  const r=readEntry('50g my club porridge',{mine,general:true});
  expect(r.ok).toBe(true);expect(r.items[0].id).toBe(mine[0].id);expect(r.total.kcal).toBe(190);
 });
 it('going back and forth between the two lists never mixes them up',()=>{
  for(let i=0;i<3;i++){
   expect(ids('porridge',{})).toEqual(['sachet']);
   expect(ids('porridge',{general:true}).some(id=>ownIds.has(id))).toBe(false);
   expect(ids('protein shake',{})).toEqual(['ufit']);
   expect(ids('250g rice',{general:true})).toEqual(ids('250g rice',{}));
  }
 });
 it('changing one food in what was typed works on the general list',()=>{
  const out=rewrite('200g chicken breast, 250g rice',1,{amount:'300g'},{general:true});
  expect(readEntry(out,{general:true}).items.map(x=>x.id)).toEqual(ids('200g chicken breast, 250g rice',{general:true}));
  expect(out).toMatch(/300/);
  expect(rewrite('200g chicken breast, 250g rice',1,{amount:'300g'},{})).toBe(out);
 });
});
