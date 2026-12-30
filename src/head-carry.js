// A HEAD CHECK THAT'S STILL OPEN OUTLIVES THE RECORDS AROUND IT. Resetting the app, loading a backup or erasing the phone's records can
// replace everything else. An answer of "yes" with no all-clear, or a fight that was never answered for, is carried across.
// The under-18 record's own holds are carried by restoredYouth (youth-pathway/youth-store.js), by the same rule.
export const HEAD_CARRY_KEY='o8s-head-carry';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d),obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const open=a=>obj(a)&&(a.a==='yes'&&!a.cleared||a.a==='ask');
// What's still open in these settings, by date. `extra`: a check the app already knows is open, such as the last fight's.
export function openHeads(st,today,extra=null){
 const head=obj(st?.head)?st.head:{},out=Object.fromEntries(Object.entries(head).filter(([d,a])=>day(d)&&open(a)));
 const s=st?.season,fights=s?.booked?[s.fight,...(Array.isArray(s.more)?s.more.map(x=>x?.fight):[])]:[];
 for(const f of [...fights,extra?.fight])if(day(f)&&f<today&&!head[f])out[f]={a:'ask'};
 return out;
}
// The incoming answers, with everything still open on this phone kept open. A backup can add to it and never take from it.
export const carryHeads=(carried,incoming)=>Object.keys(carried||{}).length?{...(obj(incoming)?incoming:{}),...carried}:incoming;
