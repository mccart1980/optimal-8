// STAND-IN SETS KEPT APART: the words (ChatGPT's review finding of 1 January 2027, 23:18; built by Claude).
// A record that still carries its stand-in note after reading was not put back together (adaptive-stand-in-store.js):
// another version of the app logged the day differently, or the note is from another version, or part of it cannot be
// read. The athlete did that work, so it is shown: on its own, read only, exactly as saved. It is never added to the
// day's sets and never read by the weight advice. What cannot be read is said to be there, never guessed at.
import {standInKept,savedRecord} from './adaptive-stand-in-store.js';
import {ADAPTIVE_CATALOG} from './adaptive-catalog.js';
import {exerciseTitle} from './exercise-how.js';

const nameOf=id=>{const e=ADAPTIVE_CATALOG.find(x=>x.id===id);return e?exerciseTitle(e)||null:null;};
const setSaid=x=>(x.weight?x.weight+' kg × ':'')+(x.reps!=null?x.reps+' reps':x.seconds!=null?x.seconds+'s':x.distanceM!=null?x.distanceM+' m':'done');
// A stand-in day that cannot be written in the form every build opens: it can only have come from the saved copy, where
// it is carried as it was. Read from the record itself, so it is said with or without a note beside it.
const onlyHere=(record,ledger)=>!!ledger&&Array.isArray(record?.swaps)&&savedRecord(ledger,record)===null;
export function keptStandIn(record,ledger=null){
 const stuck=onlyHere(record,ledger),k=standInKept(record)||(stuck?{kind:'none',items:[],unread:false}:null);if(!k)return null;
 const lines=k.items.map(x=>{const to=nameOf(x.to)||'An exercise this version does not know',from=nameOf(x.from);
  return {id:x.to,text:to+(from?', in place of '+from:'')+': '+(x.sets.length?x.sets.map(setSaid).join(', '):'no finished sets')+'.'};});
 return {title:k.kind==='none'?'About how this workout is saved':'Kept apart from this workout',lines,
  why:lines.length?'These sets do not match the rest of this workout as it is saved, so they are shown on their own. They are not in the set count, and no weight advice uses them.':null,
  older:stuck?'Older versions of the app cannot open this workout as it is saved. It is safe in this version. Make a backup before you change to another version.':null,
  unread:!k.unread?null:k.kind==='another-version'?'This workout holds a stand-in saved by another version of the app. This version cannot read it. It is kept exactly as it was saved.':'Part of what is saved here cannot be read by this version of the app. It is kept exactly as it was saved.'};
}
