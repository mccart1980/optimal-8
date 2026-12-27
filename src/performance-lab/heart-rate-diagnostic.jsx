import React,{useEffect,useRef,useState,useMemo} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Btn,Lab,Note,C} from '../ui.jsx';
import {decodeHeartRateMeasurement} from './heart-rate-protocol.js';
const idle={phase:'idle',devices:[],selectedId:null,connectionId:null};
const description={'idle':'Not connected','checking-bluetooth':'Checking Bluetooth permission…','scanning':'Finding heart-rate sensors…','scan-finished':'Scan complete','connecting':'Connecting…','discovering-services':'Checking sensor services…','connected':'Connected','permission-denied':'Bluetooth permission not granted','bluetooth-off':'Bluetooth is switched off','unsupported':'Bluetooth is not available','connection-timeout':'Connection timed out','disconnected':'Sensor disconnected','disconnecting':'Disconnecting…','bluetooth-resetting':'Bluetooth is resetting','connection-failed':'Could not connect','heart-rate-service-unavailable':'Heart-rate service unavailable','heart-rate-measurement-unavailable':'Heart-rate measurements unavailable','notification-unavailable':'Sensor data subscription unavailable','measurement-unavailable':'Sensor data interrupted'};
export function HeartRateDiagnostic({sensor:providedSensor}){
 const sensor=useMemo(()=>providedSensor||registerPlugin('FighterHeartRate'),[providedSensor]);
 const [state,setState]=useState(idle),[reading,setReading]=useState(null),[available,setAvailable]=useState(false),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const actual=useRef(idle),seq=useRef(0),latest=useRef(null),alive=useRef(false);
 const acceptState=s=>{if(!s||typeof s.phase!=='string'||!Array.isArray(s.devices)||!alive.current||(Number.isFinite(s.stateVersion)&&Number.isFinite(actual.current.stateVersion)&&s.stateVersion<actual.current.stateVersion))return;
  if(s.phase!=='connected'||s.connectionId!==actual.current.connectionId){seq.current=0;latest.current=null;setReading(null);}
  actual.current=s;setState(s);};
 useEffect(()=>{
  let unsub=[],active=true;alive.current=true;setAvailable(false);
  const packet=p=>{
   const s=actual.current;
   if(!active||s.phase!=='connected'||p?.deviceId!==s.selectedId||p?.connectionId!==s.connectionId||!Number.isSafeInteger(p.sequence)||p.sequence<=seq.current)return;
   // No RR estimates from a skipped receipt. A new observed BPM can still be shown.
   const gap=seq.current!==0&&p.sequence!==seq.current+1;seq.current=p.sequence;
   const now=Date.now();if(!Number.isFinite(p.receivedAt)||p.receivedAt>now+1000||p.receivedAt<now-5000){latest.current=null;setReading(null);return;}
   try{const r=decodeHeartRateMeasurement(p.bytes);const next={bpm:r.bpm,contact:r.contact,rrAvailable:r.rrAvailable&&!gap,receivedAt:p.receivedAt};latest.current=next;setReading(next);}catch{latest.current=null;setReading(null);setNotice('Invalid sensor packet. No reading recorded.');}
  };
  (async()=>{try{for(const [event,handle] of [['state',acceptState],['packet',packet]]){const sub=await sensor.addListener(event,handle);if(!active){await sub.remove();return;}unsub.push(sub);}
   const s=await sensor.status();if(active){acceptState(s);setAvailable(true);}
  }catch{if(active)setNotice('Native sensor bridge unavailable.');}})();
  const expiry=setInterval(()=>{if(latest.current&&Date.now()-latest.current.receivedAt>5000){latest.current=null;setReading(null);}},1000);
  return()=>{active=false;alive.current=false;clearInterval(expiry);for(const sub of unsub)void sub.remove();void sensor.close().catch(()=>{});};
 },[sensor]);
 const action=async f=>{setBusy(true);setNotice('');try{const s=await f();if(alive.current)acceptState(s);}catch{if(alive.current)setNotice('Sensor action was not completed. Try disconnecting and scanning again.');}finally{if(alive.current)setBusy(false);}};
 const canScan=available&&!busy&&!state.selectedId&&!state.closing&&!['checking-bluetooth','scanning','disconnecting'].includes(state.phase);
 return <section aria-label="Performance Lab heart-rate diagnostic" style={{marginTop:18}}>
  <Lab>Performance Lab · Heart rate (development)</Lab>
  <Note>Connect your selected Bluetooth heart-rate sensor. This foreground diagnostic shows live readings and detects beat intervals only; it does not save, upload, change your readiness, or recommend training. Locking your phone or leaving this screen stops the connection. A guided HRV test is not ready.</Note>
  <p role="status" style={{color:C.chalk}}>{description[state.phase]||'Sensor status unavailable'}</p>
  <Btn dis={!canScan} s={{width:'100%'}} on={()=>action(()=>sensor.scan())}>FIND HEART-RATE SENSOR</Btn>
  {!state.selectedId&&!state.closing&&state.devices.map(d=><Btn key={d.id} dis={busy} s={{width:'100%',marginTop:8}} on={()=>action(()=>sensor.connect({deviceId:d.id}))}>CONNECT {d.name}</Btn>)}
  {state.phase!=='idle'?<Btn dis={busy} s={{width:'100%',marginTop:8}} on={()=>action(()=>sensor.close())}>DISCONNECT / STOP SCAN</Btn>:null}
  {state.phase==='connected'?<section aria-label="Current sensor measurement"><strong style={{color:C.chalk,fontSize:28}}>{reading?.bpm==null?'No current reading':reading.bpm+' bpm'}</strong><Note>{reading?.contact==='lost'?'Check sensor contact.':reading?.rrAvailable?'Beat intervals detected; HRV quality validation is still required.':'No verified beat intervals available.'}</Note></section>:null}
  {notice?<p role="alert">{notice}</p>:null}
 </section>;
}
