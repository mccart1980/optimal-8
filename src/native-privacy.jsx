import React,{useState} from "react";
import {registerPlugin} from "@capacitor/core";
import {C,Btn,Note,Lab} from "./ui.jsx";
const idsFromEnv=()=>String(import.meta.env.VITE_FIGHTER_STORE_PRODUCTS||"").split(",").map(x=>x.trim()).filter(x=>/^com\.optimalfighter\.training\.[a-zA-Z0-9._-]+$/.test(x));
export function NativeCommercePanel({ids=idsFromEnv(),store=registerPlugin("FighterCommerce")}){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(""),[products,setProducts]=useState([]);
 const run=async(fn)=>{if(busy)return;setBusy(true);setStatus("");try{await fn();}catch{setStatus("App Store status was not confirmed. Try again later.");}finally{setBusy(false);}};
 const say=result=>{const valid=(result.ids||[]).filter(id=>ids.includes(id));setStatus(valid.length?"Verified access: "+valid.join(", "):"No verified purchases found for the configured products.");};
 if(!ids.length)return <section data-testid="commerce-unconfigured"><Lab>App Store purchases</Lab><Note>No paid product is configured in this test version. Training access is not gated, and no purchase or subscription is started.</Note></section>;
 return <section data-testid="native-commerce"><Lab>App Store purchases</Lab><Note>Check or restore past purchases with Apple. A purchase is not available in this test version.</Note>
   <Btn dis={busy} s={{width:"100%",marginTop:8}} on={()=>run(async()=>{const r=await store.products({ids});setProducts(r.products||[]);})}>CHECK STORE PRODUCTS</Btn>
   {products.map(p=><Note key={p.id}>{p.name} · {p.price} {p.subscription?"(subscription)":""}</Note>)}
   <Btn dis={busy} s={{width:"100%",marginTop:8}} on={()=>run(async()=>say(await store.entitlements({ids})))}>CHECK PURCHASES</Btn>
   <Btn dis={busy} s={{width:"100%",marginTop:8}} on={()=>run(async()=>say(await store.restore({ids})))}>RESTORE PURCHASES</Btn>
   {status?<p role="status" style={{fontSize:14,color:C.chalk}}>{status}</p>:null}
 </section>;
}

export function NativePrivacyPanel({accountConfigured=!!import.meta.env.VITE_FIGHTER_ACCOUNT_ENDPOINT}){
 return <section data-testid="native-privacy-panel">
   <Lab>Training and personal records</Lab>
   <Note>Training entries, body measurements, food, memos and photos are stored in the app's protected local records. You can train offline without creating an account. Keep a separate backup in a secure place.</Note>
   <Lab>Account backup and removal</Lab>
   <Note>{accountConfigured?"If you choose to enable account backup, the app sends the entered training records to the account service. It can include private memos and photos. You can pause backup, export or restore, delete the account and separately remove this phone's records in Backup.":"No account service is connected in this test version. Nothing is sent to an account server. Manual export creates a file that may contain personal information; choose where to save it carefully."}</Note>
   <Lab>Apple Health</Lab><Note>Viewing your Apple Health readings is optional and read-only. Those displayed readings are not added to your training log or sent to an account server. Connected strap or Watch workout measurements may be saved privately with your training records. In the personal iPhone app, you can separately choose to save a completed, linked Apple Watch workout to Apple Fitness. This is off by default and unavailable in the test app. Apple controls Fitness ring credit. Change Health permissions at any time.</Note>
   <Lab>Timers</Lab><Note>Notifications and the Lock Screen timer are optional. The Lock Screen timer shows generic timing only, not private workout details. Copy or restore records only when no clock is running.</Note>
   <Lab>Training safety</Lab><Note>Fighter provides general strength and conditioning programmes, not medical diagnosis, treatment or individually supervised coaching. Train within your abilities, adjust or stop if you are unwell or in pain, and seek advice from an appropriate healthcare professional or qualified coach where needed.</Note>
   <Lab>Physique goals and results</Lab><Note>Reference pictures guide your chosen training focus. Nutrition targets are based on your own profile and selected goals. Individual results vary with training, recovery, nutrition, health and personal circumstances; a specific appearance or result is not guaranteed. Your image stays private unless you separately consent to a configured analysis service.</Note>
   <Lab>Public release</Lab><Note>This is a test version. The final public privacy notice, contact details, retention policy and commercial terms require review once the production service and business details are chosen.</Note>
   <NativeCommercePanel/>
 </section>;
}
