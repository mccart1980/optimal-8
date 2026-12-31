import {validateAdaptiveBackup} from './adaptive-backup-schema.js';
import {readYouth} from './youth-pathway/youth-store.js';
/* A Fighter export is a complete snapshot, not arbitrary JSON. The reset
   action is deliberately separate; historic exports may omit newer fields. */
const obj=x=>x!=null&&typeof x==="object"&&!Array.isArray(x);
const objects=["st","done","log","maxes","readyMap","sparMap","swapMap","boxMap","notes","imDay","imWk","calis","morning","photos","flowAt","fdays","menuAll","shop","eat"];
const arrays=["maxHist","body","forge","hwLog","imSit","imHard","foods","tape"];
export function parseFighterBackup(text){
  const d=JSON.parse(String(text));
  if(!obj(d)||!obj(d.st))throw Error("Not a Fighter backup");
  // Modern exports have all three keys. Historic Fighter backups could
  // omit log/done; recognise their actual programme/settings signature.
  const modern=obj(d.done)&&obj(d.log);
  const legacy=/^\d{4}-\d{2}-\d{2}$/.test(d.st.start||"") &&
    (d.st.v12===true||obj(d.st.season)||Array.isArray(d.st.plans)) &&
    (obj(d.maxes)||obj(d.log)||obj(d.done));
  if(!modern&&!legacy)throw Error("Not a Fighter backup");
  for(const k of objects)if(k in d&&!obj(d[k]))throw Error("Invalid "+k);
  for(const k of arrays)if(k in d&&!Array.isArray(d[k]))throw Error("Invalid "+k);
  for(const k of ["fuel","cook"])if(k in d&&d[k]!=null&&!obj(d[k]))throw Error("Invalid "+k);
  for(const v of Object.values(d.log||{}))if(!obj(v)||("sets" in v&&(!Array.isArray(v.sets)||v.sets.some(t=>t!=null&&!obj(t)))))throw Error("Invalid log entry");
  for(const v of Object.values(d.done||{}))if(!Array.isArray(v))throw Error("Invalid completed records");
  if('adaptiveLedger' in d)validateAdaptiveBackup(d.adaptiveLedger);
  if(d.youth!=null)readYouth(JSON.stringify(d.youth));
  if("fweek" in d&&(!Number.isFinite(Number(d.fweek))||Number(d.fweek)<1))throw Error("Invalid week");
  return d;
}
