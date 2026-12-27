import {createPhysiqueVisionFlow} from "./physique-vision.js";
import {registerPlugin} from "@capacitor/core";
import {createAccountAPI} from "./account-api.js";
import {createAccountSync} from "./account-sync.js";
import {createAdaptiveAthleteStore} from "./adaptive-storage.js";
import {createNativeBackupDevice} from "./native-backup-device.js";
let runtime=null;
export const getNativeAccountRuntime=()=>runtime;
export function createNativeVault(plugin=registerPlugin("FighterAccountVault")){
 return {
   async read(){const {session}=await plugin.read();return session?JSON.parse(session):null;},
   write:s=>plugin.write({session:JSON.stringify(s)}),
   clear:()=>plugin.clear(),
 };
}
export function scheduleAccountBackups(controller,storage,device,{delay=1800,retryDelay=60000}={}){
 let timer=0,closed=false;
 const schedule=(wait=delay)=>{if(closed)return;clearTimeout(timer);timer=setTimeout(sync,wait);};
 async function sync(){
   try{
     const s=await controller.status();if(!s.enabled)return;
     const result=await controller.syncNow();
     // No rapid network loops; a failed upload remains durable and pending.
     if(result.status==="pending")schedule(retryDelay);
   }catch{}
 }
 const unsubscribe=storage.subscribe(keys=>{if(device.isTrainingChange(keys))schedule();});
 const visible=()=>{if(document.visibilityState==="visible")schedule();};
 window.addEventListener("online",visible);document.addEventListener("visibilitychange",visible);
 schedule();
 return()=>{closed=true;clearTimeout(timer);unsubscribe();window.removeEventListener("online",visible);document.removeEventListener("visibilitychange",visible);};
}
export function initNativeAccountRuntime(storage,endpoint=import.meta.env.VITE_FIGHTER_ACCOUNT_ENDPOINT,visionPolicy=null){
 // No service URL is configured in the development or live build. Never
 // contact an account host (or display fake cloud success) in that state.
 if(!endpoint)return null;
 const api=createAccountAPI({endpoint}),device=createNativeBackupDevice(storage),vault=createNativeVault();
 const adaptiveStore=import.meta.env.DEV&&import.meta.env.VITE_FIGHTER_ADAPTIVE_CANDIDATE==="true"&&import.meta.env.VITE_FIGHTER_COACH_DEV==="true"?createAdaptiveAthleteStore(storage):null;
 const controller=createAccountSync({api,device,vault,adaptiveStore,onStatus:result=>window.dispatchEvent(new CustomEvent("fighter-account-status",{detail:result}))});
 const stop=scheduleAccountBackups(controller,storage,device);
 const vision=visionPolicy?createPhysiqueVisionFlow({policy:visionPolicy,request:controller.analyzeReference}):null;
 runtime={controller,device,stop,vision};
 return runtime;
}
