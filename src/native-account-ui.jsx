import React,{useEffect,useState} from "react";
import {C,Btn,Note,Lab,bdy,dsp} from "./ui.jsx";
import {getNativeAccountRuntime} from "./native-account-runtime.js";
import {CoachModePanel} from "./coach-mode-ui.jsx";
const statusText=r=>({
  "signed-in":"Signed in. Automatic backup is still off.",
  "backed-up":"Backup confirmed.",
  "pending":"Saved on this phone. Backup has not been confirmed.",
  "conflict":"A different backup exists. Your local records have not been overwritten.",
  "off":"Automatic backup is off.",
  "restored":"Backup restored. Your previous phone records are saved as a safety copy.",
  "signed-out":r?.revoked?"Signed out. Your local records are still on this phone.":"Signed out on this phone; server sign-out was not confirmed.",
  "deleted":r?.localCleanup===false?"Server account deleted; local sign-in cleanup needs retry.":"Server account and backups deleted. Local training records are still here.",
  "sign-in-required":"Sign in again to resume backups.",
  "local-erased":"Local records removed.",
  "age-links-refresh-required":"Coach links removed on the server. Refresh Coach Mode to update the phone calendar; private past records remain.",
})[r?.status]||"";
export function NativeAccountPanel({runtime=getNativeAccountRuntime(),canReplace=()=>true,onReload=()=>window.location.reload(),onExportSafety,coachInitialMode='athlete',onCoachSelected}){
 const [info,setInfo]=useState({account:null,enabled:false}),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[age,setAge]=useState(""),[ageStatus,setAgeStatus]=useState(null),[consent,setConsent]=useState(false),[remote,setRemote]=useState(null),[choice,setChoice]=useState(null),[deleteWord,setDeleteWord]=useState("");
 const controller=runtime?.controller;
 const refresh=async()=>{if(controller){const next=await controller.status();setInfo(next);if(next.account&&controller.ageConfirmation){try{const result=await controller.ageConfirmation();setAgeStatus(result);}catch{setAgeStatus(null);}}else setAgeStatus(null);}};
 useEffect(()=>{
   if(!controller)return;
   refresh().catch(()=>setNotice("Account status unavailable. Your training data is still on this phone."));
   const onStatus=e=>{setNotice(statusText(e.detail));refresh().catch(()=>{});};
   window.addEventListener("fighter-account-status",onStatus);
   return()=>window.removeEventListener("fighter-account-status",onStatus);
 },[controller]);
 const perform=async(fn,{reload=false,clearPassword=false}={})=>{
   if(busy)return;setBusy(true);setNotice("");
   try{
     const result=await fn();setNotice(statusText(result)||"Done.");await refresh();setChoice(null);
     if(reload&&(result?.status==="restored"||result?.status==="local-erased"))onReload();
   }catch(e){setNotice(e.message||"Couldn't complete that. Your local records are unchanged.");}
   finally{if(clearPassword)setPassword("");setBusy(false);}
 };
 const input={width:"100%",minHeight:48,background:C.raise,border:"1px solid "+C.line,borderRadius:10,color:C.chalk,fontSize:18,padding:10,boxSizing:"border-box"};
 const button={width:"100%",marginTop:8};
 const chooseRemote=()=>perform(async()=>{const r=await controller.checkRemote();setRemote(r);return {status:r.hasBackup?"conflict":"off"};});
 const reloadAllowed=()=>{if(!canReplace())throw Error("Stop the running timer before replacing this phone's records.");};
 if(!controller)return <section data-testid="account-unavailable"><Lab>Account and automatic backup</Lab><Note>Online accounts are not connected in this test version. Your training stays on this iPhone. Manual export and restore still work.</Note></section>;
 return <section data-testid="native-account-panel" style={{marginBottom:16}}>
   <Lab>Account and automatic backup</Lab>
   {!info.account?<>
     <Note>Optional. You can train without an account. Sign in does not upload any training data.</Note>
     <label style={{display:"block",...bdy,marginTop:8}}>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} style={input}/></label>
     <label style={{display:"block",...bdy,marginTop:8}}>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} style={input}/></label>
     <Btn dis={busy||!email||!password} s={button} on={()=>perform(()=>controller.signIn(email,password),{clearPassword:true})}>SIGN IN</Btn>
     {!info.bound&&controller.confirmAge?<label style={{display:"block",...bdy,marginTop:8}}>Age in years (optional for backup; required to connect to coaches)<input type="number" min="13" max="100" step="1" value={age} onChange={e=>setAge(e.target.value)} style={input}/></label>:null}
     {!info.bound?<Btn dis={busy||!email||password.length<12||(age!==""&&(!Number.isInteger(Number(age))||Number(age)<13||Number(age)>100))} s={button} on={()=>perform(()=>age===""?controller.register(email,password):controller.register(email,password,Number(age)),{clearPassword:true})}>CREATE ACCOUNT</Btn>:<Note>This phone is bound to its existing athlete profile. Sign in to that account or export and remove the local records before setting up another.</Note>}
     {info.bound?<Btn c={C.oxide} dis={busy} s={button} on={()=>setChoice("erase")}>REMOVE THIS PHONE'S RECORDS…</Btn>:null}
   </>:<>
     <div style={{...dsp,fontSize:18,color:C.chalk,marginTop:6,overflowWrap:"anywhere"}}>{info.account.email}</div>
     {controller.confirmAge&&<details><summary>Private age confirmation for coaching</summary><Note>{ageStatus?.adult?"Adult age confirmed by the account holder.":"Age not confirmed as adult; connecting to coaches and shared nutrition are unavailable."} This is self-reported and not visible to a coach. Changing age pauses shared nutrition targets. Clearing age or confirming an under-18 age also removes coach links and their shared records; your private training records remain. You can reconnect as an eligible adult with a new invitation.</Note><label style={{...bdy,display:"block"}}>My age in years<input style={input} type="number" min="13" max="100" step="1" value={age} onChange={e=>setAge(e.target.value)}/></label><Btn dis={busy||age===""||!Number.isInteger(Number(age))||Number(age)<13||Number(age)>100} on={()=>perform(()=>controller.confirmAge({age:Number(age),confirmed:true}))}>CONFIRM MY AGE</Btn><Btn dis={busy} on={()=>perform(()=>controller.confirmAge({age:null,confirmed:true}))}>CLEAR AGE & REMOVE COACH LINKS</Btn></details>}
     {import.meta.env.DEV&&import.meta.env.VITE_FIGHTER_COACH_DEV==="true"?<CoachModePanel controller={controller} account={info.account} initialMode={coachInitialMode} onModeChange={role=>{if(role==="coach")onCoachSelected?.();}}/>:null}
     <Note>{info.enabled?"Automatic backup enabled.":"Automatic backup is off."} {info.pending?"An upload is pending.":""}</Note>
     {info.updatedAt?<Note>Last confirmed backup: {new Date(info.updatedAt).toLocaleString("en-GB")}</Note>:null}
     {info.conflict!=null?<Note c={C.warn}>Another backup version needs your choice. Nothing has been overwritten.</Note>:null}
     {!info.enabled?<>
       <label style={{display:"flex",alignItems:"flex-start",gap:10,...bdy,fontSize:14,color:C.chalk,marginTop:10}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I want automatic backups of my entered training, measurements, memos, food records and photos to this account. I can turn them off or delete the account.</label>
       <Btn dis={busy||!consent} s={button} fill on={()=>perform(()=>controller.enableBackup(consent))}>ENABLE AUTOMATIC BACKUP</Btn>
     </>:<>
       <Btn dis={busy} s={button} on={()=>perform(()=>controller.syncNow())}>BACK UP NOW</Btn>
       <Btn dis={busy} s={button} on={()=>perform(()=>controller.disableBackup())}>TURN BACKUP OFF</Btn>
     </>}
     <Btn dis={busy} s={button} on={chooseRemote}>CHECK ACCOUNT BACKUP</Btn>
     {remote?.hasBackup?<div style={{border:"1px solid "+C.line,borderRadius:10,padding:12,marginTop:10}}>
       <Note>Account backup version {remote.revision}: {remote.updatedAt?new Date(remote.updatedAt).toLocaleString("en-GB"):"date unavailable"}.</Note>
       <Btn dis={busy} s={button} on={()=>setChoice("restore")}>RESTORE THIS ACCOUNT COPY…</Btn>
       <Btn dis={busy} s={button} on={()=>setChoice("keep")}>USE THIS PHONE'S COPY INSTEAD…</Btn>
     </div>:null}
     <Btn dis={busy} s={button} on={()=>perform(async()=>{setRemote(null);return controller.signOut()})}>SIGN OUT</Btn>
     <Btn c={C.oxide} dis={busy} s={button} on={()=>{setChoice("delete");setDeleteWord("");setPassword("");}}>DELETE ACCOUNT…</Btn>
   </>}
   {choice==="restore"?<><Note c={C.warn}>Replace the phone's training records with the selected account backup? The current phone copy is kept locally as a safety backup. Stop any running timer first.</Note><Btn dis={busy} c={C.oxide} s={button} on={()=>perform(()=>{reloadAllowed();return controller.restoreRemote({revision:remote.revision,confirmed:true})},{reload:true})}>REPLACE WITH ACCOUNT COPY</Btn></>:null}
   {choice==="keep"?<><Note c={C.warn}>Confirm that this phone's records should replace the displayed version of the account backup. A newer change from another device will still stop the upload.</Note><Btn dis={busy} c={C.oxide} s={button} on={()=>perform(()=>controller.keepLocal({revision:remote.revision,confirmed:true}))}>BACK UP THIS PHONE INSTEAD</Btn></>:null}
   {choice==="delete"?<><Note c={C.warn}>This deletes the account and its server backups, and revokes other sessions. Local records are kept for export or separate removal. This cannot undo a Store subscription; subscription management will be separate.</Note><label style={{...bdy,display:"block"}}>Re-enter password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} style={input}/></label><label style={{...bdy,display:"block",marginTop:8}}>Type DELETE<input value={deleteWord} onChange={e=>setDeleteWord(e.target.value)} style={input}/></label><Btn dis={busy||deleteWord!=="DELETE"||!password} c={C.oxide} s={button} on={()=>perform(()=>controller.deleteAccount({password,confirmed:true}),{clearPassword:true})}>DELETE MY ACCOUNT AND BACKUPS</Btn></>:null}
   {choice==="erase"?<><Note c={C.warn}>This permanently removes every local record and local safety copy from this phone. Export a file first. A head injury check that’s still open stays on the phone until it’s settled. It does not delete a separate online account.</Note><Btn dis={busy} c={C.oxide} s={button} on={()=>perform(()=>{reloadAllowed();return controller.eraseLocal({confirmed:true})},{reload:true})}>ERASE RECORDS ON THIS PHONE</Btn></>:null}
   {choice?<Btn dis={busy} s={button} on={()=>setChoice(null)}>CANCEL</Btn>:null}
   {onExportSafety?<Btn dis={busy} s={button} on={()=>perform(async()=>{const saved=await runtime.device.readSafety();if(!saved)throw Error("No previous phone copy is stored.");const r=await onExportSafety(JSON.stringify(saved));if(r!=="shared"&&r!=="downloaded")throw Error("Backup file was not saved.");return {status:"backed-up"};})}>EXPORT PREVIOUS PHONE COPY</Btn>:null}
   {notice?<p role="status" style={{...bdy,color:C.chalk,fontSize:14}}>{notice}</p>:null}
   {busy?<div role="status" aria-live="polite" style={{position:"fixed",inset:0,zIndex:500,display:"grid",placeItems:"center",background:C.scrim,color:C.chalk,fontSize:18}}>Working on your records…</div>:null}
 </section>;
}
