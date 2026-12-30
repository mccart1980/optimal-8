import {NUTRITION_GUIDANCE_KEY} from './nutrition-guidance.js';
import {PHYSIQUE_REFERENCE_KEY} from "./physique-goal.js";
import {parseFighterBackup} from "./backup-check.js";
import {verifyLocalCoachLedger} from "./coach-local-activation.js";
import {ADAPTIVE_ATHLETE_KEY,validateAdaptiveBackup} from "./adaptive-backup-schema.js";
import {HEAD_CARRY_KEY,openHeads,carryHeads} from "./head-carry.js";
import {YOUTH_KEY,youthBackup,restoredYouth} from "./youth-pathway/youth-store.js";
const META="o8s-account-sync",SAFETY="o8s-account-safety";
// Exactly the manual export's training records. Credentials, sync bookkeeping,
// ephemeral timers/navigation and future HealthKit-only data are excluded.
export const BACKUP_FIELDS=Object.freeze({
 st:"o8s-settings",done:"o8s-done",log:"o8s-log",maxes:"o8s-maxes",maxHist:"o8s-maxhist",body:"o8s-body",
 readyMap:"o8s-ready",sparMap:"o8s-spar",swapMap:"o8s-swap",boxMap:"o8s-box",notes:"o8s-notes",forge:"o8s-forge",fweek:"o8s-fweek",
 hwLog:"o8s-hw",imDay:"o8s-imday",imSit:"o8s-imsit",imHard:"o8s-imhard",imWk:"o8s-imwk",calis:"o8s-calis",
 morning:"o8s-morning",photos:"o8s-photos",fuel:"o8s-fuel",flowAt:"o8s-flow",fdays:"o8s-fday",menuAll:"o8s-menu",
 cook:"o8s-cook",foods:"o8s-foods",shop:"o8s-shop",tape:"o8s-tape",eat:"o8s-eat"
});
const keys=new Set([...Object.values(BACKUP_FIELDS),ADAPTIVE_ATHLETE_KEY,YOUTH_KEY]);
const listKeys=new Set(["maxHist","body","forge","hwLog","imSit","imHard","foods","tape"]);
const defaultFor=k=>k==="fweek"?1:k==="fuel"||k==="cook"?null:listKeys.has(k)?[]:{};
const parse=(json,fallback)=>json==null?fallback:JSON.parse(json);
export function createNativeBackupDevice(storage){
 const readMeta=async()=>parse((await storage.get(META))?.value,null);
 return {
  isTrainingChange:changed=>changed.some(k=>keys.has(k)),
  readMeta,
  async readTrainingProfile(today){
    const st=parse((await storage.get(BACKUP_FIELDS.st))?.value,null);
    if(!st||st.welcome)throw Error("Complete your athlete profile first.");
    const plans=[st.season,...(st.plans||[]).map(p=>p.inputs)].filter(Boolean);
    const fights=plans.flatMap(p=>p.booked?[p.fight,...(p.more||[]).map(x=>x.fight)]:[]).filter(f=>typeof f==="string"&&f<today);
    const medicalHold=fights.some(f=>{const h=st.head?.[f];return !h||h.a==="yes"&&!h.cleared;})||Object.values(st.head||{}).some(h=>h?.a==="yes"&&!h.cleared);
    return {athlete:st.athleteProfile,medicalHold,campHold:!!st.season?.booked};
  },
  writeMeta:m=>storage.set(META,JSON.stringify(m)),
  readSafety:async()=>parse((await storage.get(SAFETY))?.value,null),
  async snapshot(){
    const raw=await storage.snapshot("o8s-"),out={};
    for(const [field,key] of Object.entries(BACKUP_FIELDS))out[field]=parse(raw[key],defaultFor(field));
    const adaptive=parse(raw[ADAPTIVE_ATHLETE_KEY],null);if(adaptive!==null){out.adaptiveLedger=validateAdaptiveBackup(adaptive);await verifyLocalCoachLedger(adaptive.ledger);}
    const youth=youthBackup(raw[YOUTH_KEY]);if(youth)out.youth=youth;
    // No uninitialised welcome/empty profile can be backed up automatically.
    if(!raw[BACKUP_FIELDS.st])throw Error("Training profile not yet ready");
    return parseFighterBackup(JSON.stringify(out));
  },
  async restoreAtomically(snapshot,meta,previous){
    const d=parseFighterBackup(JSON.stringify(snapshot));
    // This path restores modern account snapshots. Older browser backups
    // continue through the existing manual migration/import screen.
    if(d.adaptiveLedger)await verifyLocalCoachLedger(d.adaptiveLedger.ledger);
    if(!d.done||!d.log)throw Error("Account backup is not a current app snapshot");
    const values=Object.fromEntries(Object.entries(BACKUP_FIELDS).map(([field,key])=>[key,JSON.stringify(field in d?d[field]:defaultFor(field))]));
    values[META]=JSON.stringify(meta);values[SAFETY]=JSON.stringify(previous);values["o8s-migrated"]="true";
    if(d.adaptiveLedger)values[ADAPTIVE_ATHLETE_KEY]=JSON.stringify(d.adaptiveLedger);
    const day=new Date().toISOString().slice(0,10),heads=openHeads(parse((await storage.get(BACKUP_FIELDS.st))?.value,null),day);
    if(Object.keys(heads).length)values[BACKUP_FIELDS.st]=JSON.stringify({...(d.st||{}),head:carryHeads(heads,d.st?.head)});
    const young=restoredYouth((await storage.get(YOUTH_KEY))?.value??null,d.youth||null,day);if(young)values[YOUTH_KEY]=JSON.stringify(young);
    await storage.transaction(values,["o8s-native-timer","o8s-view",PHYSIQUE_REFERENCE_KEY,NUTRITION_GUIDANCE_KEY,...(d.adaptiveLedger?[]:[ADAPTIVE_ATHLETE_KEY]),...(young?[]:[YOUTH_KEY])]);
  },
  async eraseLocal(){
    const raw=await storage.snapshot(),day=new Date().toISOString().slice(0,10),keep={};
    // Everything goes but a head-injury hold that's still on: the hold itself, and nothing else about the person.
    let st=null;try{st=parse(raw[BACKUP_FIELDS.st],null);}catch{/* can't be read: the under-18 record below still speaks for itself */}
    const heads=openHeads(st,day);if(Object.keys(heads).length)keep[HEAD_CARRY_KEY]=JSON.stringify(heads);
    const young=restoredYouth(raw[YOUTH_KEY]??null,null,day);if(young)keep[YOUTH_KEY]=JSON.stringify(young);
    await storage.transaction(keep,Object.keys(raw).filter(k=>/^o[5-8]s?-[a-zA-Z0-9-]+$/.test(k)&&!Object.hasOwn(keep,k)));
  },
 };
}
