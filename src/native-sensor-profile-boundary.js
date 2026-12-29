// Sensor captures belong to an explicit profile generation. Never discard
// an outstanding capture or replace a generation before a successful atomic restore.
let replacing=false,cleanupRequired=false;
export const sensorProfileReplacementPending=()=>replacing||cleanupRequired;
export const sensorProfileCleanupRequired=()=>cleanupRequired;
export async function retrySensorProfileCleanup(clear){
 if(!cleanupRequired||replacing)return !cleanupRequired;
 replacing=true;try{await clear();cleanupRequired=false;return true;}catch{return false;}finally{replacing=false;}
}
export async function replaceProfileWithSensorBoundary({prepare,newDiaryJSON,commit,clear,values,diaryKey}){
 if(replacing)throw Error('A record replacement is already in progress.');
 if(cleanupRequired)throw Error('Reset the previous sensor connection before replacing records.');
 if(typeof prepare!=='function'||typeof newDiaryJSON!=='function'||typeof commit!=='function'||typeof clear!=='function'||!diaryKey)throw Error('Sensor record replacement is unavailable.');
 replacing=true;
 try{
   await prepare();
   const next=Object.freeze({...values,[diaryKey]:newDiaryJSON()});
   await commit(next);
   try{await clear();return {committed:true,cleanupFailed:false};}
   catch{cleanupRequired=true;return {committed:true,cleanupFailed:true};}
 }finally{replacing=false;}
}
