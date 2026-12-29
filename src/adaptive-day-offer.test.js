import {it,expect} from 'vitest';
import {alternativeGymDay,gymDayTargets,dayChangeEffects,alternativePowerDay,sparringSlot,DAY_OFFER_MEASURES} from './adaptive-availability-option.js';
import {createAdaptivePrescription as make} from './adaptive-prescription-core.js';
// Invented athletes only.
const full=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const fighter={id:'c7-day',version:1,start:'2026-12-28',age:30,days:['mon','wed','sat'],minutes:90,priority:'balanced',experience:'some',equipment:full,combat:{tue:'hard',thu:'hard',sat:'moderate'},combatMinutes:{tue:90,thu:90,sat:60}};
const oneHard={...fighter,days:['mon','wed'],minutes:60,combat:{thu:'hard'},combatMinutes:{thu:90}};
const wouldLosePulling={...fighter,minutes:60,priority:'engine',experience:'experienced',combat:{tue:'hard',thu:'hard'},combatMinutes:{tue:90,thu:90}};
const normal=p=>p.weeks.filter(w=>w.phase!=='recovery');
it('offers one change that takes leg work off the day before hard sparring, states what goes up, and loses nothing in any week',()=>{
 const base=make(fighter),copy=structuredClone(base),offer=alternativeGymDay(fighter,base);
 expect(offer).toMatchObject({from:'mon',to:'sun',fromSlot:'before',normalWeeks:9,nothingLost:true,losses:[],placement:{before:36,after:0}});
 expect(offer.gains).toEqual([{key:'squat',label:'Loaded squat-type sets',before:45,after:51},{key:'accessory',label:'Smaller-muscle sets',before:18,after:30},{key:'neck',label:'Neck sets',before:9,after:18}]);
 // The trunk total holds, but sets move between two trunk exercises. That is stated, not hidden.
 expect(offer.swaps).toEqual({down:[{id:'woodchop',label:'CABLE WOODCHOP',group:'trunk',unit:'sets',before:18,after:9,weeks:9}],up:[{id:'copenhagen-knee',label:'COPENHAGEN PLANK, KNEE OR ANKLE',group:'trunk',unit:'sets',before:9,after:18}]});
 expect(base).toEqual(copy);expect(fighter.days).toEqual(['mon','wed','sat']);
 expect(Object.values(offer.minutes).reduce((n,v)=>n+v,0)).toBe(270);
 const next=make({...fighter,days:offer.days,minutes:offer.minutes}),was=normal(base),now=normal(next);
 for(const m of DAY_OFFER_MEASURES)for(const [i,w] of now.entries())expect(m.of(w)).toBeGreaterThanOrEqual(m.of(was[i]));
 expect(next.profile.combat).toEqual(base.profile.combat);
});
it('never offers a change that gives something up, even outside the four main measures',()=>{
 const base=make(wouldLosePulling);
 expect(alternativeGymDay(wouldLosePulling,base)).toBeNull();
 // The measuring switch shows what was turned down: nine pulling sets across the normal weeks.
 expect(alternativeGymDay(wouldLosePulling,base,{losses:'stated'}).losses).toEqual([{key:'pull',label:'Pulling sets',before:27,after:18,weeks:9}]);
});
it('takes the athlete at their word when they cannot train a day: tries the next best day, then stops',()=>{
 const base=make(oneHard);
 expect(gymDayTargets(oneHard,base)).toEqual(['tue','sat','sun']);
 const first=alternativeGymDay(oneHard,base);
 expect(first).toMatchObject({from:'wed',to:'sat',nothingLost:true,placement:{before:36,after:0}});
 expect(alternativeGymDay(oneHard,base,{exclude:['sat']})).toMatchObject({from:'wed',to:'sun'});
 expect(alternativeGymDay(oneHard,base,{exclude:['sat','sun']})).toMatchObject({from:'wed',to:'tue'});
 expect(alternativeGymDay(oneHard,base,{exclude:['sat','sun','tue']})).toBeNull();
});
it('offers nothing without hard sparring, without a spare day clear of it, for older or new athletes, or with an unknown combat load',()=>{
 const none={...fighter,combat:{},combatMinutes:{}},threeHard={...fighter,days:['mon','wed','fri'],combat:{mon:'hard',wed:'hard',fri:'hard'},combatMinutes:{mon:90,wed:90,fri:90}};
 for(const x of [none,threeHard,{...fighter,age:65},{...fighter,experience:'new'},{...fighter,combatMinutes:{tue:90,thu:null,sat:60}}]){
  const base=make(x);expect(gymDayTargets(x,base)).toEqual([]);expect(alternativeGymDay(x,base)).toBeNull();
 }
 // Measuring only: the day after hard sparring is not used by the app.
 expect(gymDayTargets(threeHard,make(threeHard),{targets:'after'})).toEqual(['sat']);
});
it('says where a gym day sits against hard sparring',()=>{
 const p=make(fighter).profile;
 expect(['mon','wed','fri','tue','sun'].map(d=>sparringSlot(p,d))).toEqual(['before','between','after','same','clear']);
});
it('measures everything the older explosive-work alternative gives up, including pulling work it did not use to mention',()=>{
 const raw={id:'availability',version:1,age:30,start:'2027-01-04',experience:'some',priority:'power',equipment:['dumbbells','bench-adjustable','space','landing-ready','fast-stand-ready'],days:['mon','thu','sat'],minutes:45,combat:{tue:'hard',fri:'hard'},combatMinutes:{tue:60,fri:60}};
 const base=make(raw),option=alternativePowerDay(raw,base),effects=dayChangeEffects(base,make({...raw,days:option.days,minutes:option.minutes}));
 expect(effects.gains).toEqual([{key:'press',label:'Loaded pressing sets',before:36,after:39},{key:'power',label:'Explosive reps',before:0,after:72},{key:'practice',label:'Jump and throw practice sets',before:0,after:18}]);
 expect(effects.losses).toEqual([{key:'hinge',label:'Loaded deadlift-type sets',before:36,after:18,weeks:9},{key:'trunk',label:'Trunk sets',before:36,after:33,weeks:3},{key:'pull',label:'Pulling sets',before:36,after:33,weeks:6}]);
 expect(effects).toMatchObject({nothingLost:false,extraHardVisit:false,lowStressDayLost:false,rulesHold:true,placement:{before:72,after:36}});
});
it('counts every block the generator writes in exactly one measure',()=>{
 const seen=new Set();
 for(const raw of [fighter,oneHard,wouldLosePulling,{...fighter,priority:'power',minutes:45,equipment:['dumbbells','bench-adjustable','space','landing-ready','fast-stand-ready']},{...fighter,priority:'strength',days:['mon','tue','wed','thu','fri','sat']},{...fighter,combat:{},combatMinutes:{},minutes:30,equipment:['dumbbells','space']}])
  for(const w of make(raw).weeks)for(const s of w.sessions)for(const b of s.blocks){
   const hits=DAY_OFFER_MEASURES.filter(m=>m.key!=='easy'&&m.of({sessions:[{stress:'none',blocks:[b]}]})>0).map(m=>m.key);
   seen.add(b.kind+'/'+b.pattern);
   expect([b.kind,b.id,hits]).toEqual([b.kind,b.id,[hits[0]]]);expect(hits.length).toBe(1);
  }
 expect(seen.size).toBeGreaterThan(8);
});

it('counts squat-type and deadlift-type leg work apart: a change that trades one for the other inside the same leg total is not offered',()=>{
 // ChatGPT's cross-audit example: six gym days, one hard sparring day. Moving Wednesday to Sunday keeps 13 loaded
 // leg sets in week one but turns 9 squat-type and 4 deadlift-type into 8 and 5.
 const six={...fighter,days:['mon','tue','wed','thu','fri','sat'],priority:'engine',experience:'experienced',minutes:90,combat:{thu:'hard'},combatMinutes:{thu:90}};
 const base=make(six),moved=make({...six,days:['mon','tue','sun','thu','fri','sat']}),of=(plan,key)=>DAY_OFFER_MEASURES.find(m=>m.key===key).of(normal(plan)[0]);
 expect([of(base,'squat'),of(base,'hinge'),of(moved,'squat'),of(moved,'hinge')]).toEqual([9,4,8,5]);
 expect(dayChangeEffects(base,moved).losses.map(x=>x.key)).toContain('squat');
 expect(alternativeGymDay(six,base)).toBeNull();
});
it('lists every exercise that loses sets inside a group whose total holds, with the exercises that gain them, and never lets one vanish',()=>{
 const base=make(oneHard),offer=alternativeGymDay(oneHard,base);
 expect(offer.nothingLost).toBe(true);
 expect(offer.swaps.down).toEqual([{id:'deadbug',label:'DEAD BUG',group:'trunk',unit:'sets',before:27,after:9,weeks:9}]);
 expect(offer.swaps.up.map(x=>[x.id,x.before,x.after])).toEqual([['woodchop',0,9],['copenhagen-knee',0,9]]);
 // Checked again here exercise by exercise: anything lower in any week is on the list, and nothing drops to zero.
 const sets=w=>{const o={};for(const s of w.sessions)for(const b of s.blocks)if(b.sets)o[b.id]=(o[b.id]||0)+b.sets;return o;};
 const was=normal(base).map(sets),now=normal(make({...oneHard,days:offer.days,minutes:offer.minutes})).map(sets),listed=offer.swaps.down.map(x=>x.id);
 for(const [i,w] of was.entries())for(const [id,n] of Object.entries(w)){expect(now[i][id]||0).toBeGreaterThan(0);if((now[i][id]||0)<n)expect(listed).toContain(id);}
});
