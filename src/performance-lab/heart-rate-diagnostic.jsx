import React,{useEffect,useRef,useState,useMemo} from 'react';
import {registerPlugin} from '@capacitor/core';
import {Btn,Lab,Note,C} from '../ui.jsx';
import {decodeHeartRateMeasurement} from './heart-rate-protocol.js';
import {startStrapCapture,acceptStrapCapturePacket,interruptStrapCapture,strapCaptureActive,strapCaptureSecondsRemaining} from './guided-strap-capture.js';
const idle={phase:'idle',devices:[],selectedId:null,connectionId:null};
const description={'idle':'Not connected','checking-bluetooth':'Checking Bluetooth permission…','scanning':'Finding heart-rate sensors…','scan-finished':'Scan complete','connecting':'Connecting…','discovering-services':'Checking sensor services…','connected':'Connected','permission-denied':'Bluetooth permission not granted','bluetooth-off':'Bluetooth is switched off','unsupported':'Bluetooth is not available','connection-timeout':'Connection timed out','disconnected':'Sensor disconnected','disconnecting':'Disconnecting…','bluetooth-resetting':'Bluetooth is resetting','connection-failed':'Could not connect','heart-rate-service-unavailable':'Heart-rate service unavailable','heart-rate-measurement-unavailable':'Heart-rate measurements unavailable','notification-unavailable':'Sensor data subscription unavailable','measurement-unavailable':'Sensor data interrupted'};
export function HeartRateDiagnostic({sensor:providedSensor}){
 const sensor=useMemo(()=>providedSensor||registerPlugin('FighterHeartRate'),[providedSensor]);
 const [state,setState]=useState(idle),[reading,setReading]=useState(null),[available,setAvailable]=useState(false),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [capture,setCapture]=useState({phase:'idle'});
 const actual=useRef(idle),seq=useRef(0),latest=useRef(null),latestPacket=useRef(null),alive=useRef(false),captureRef=useRef({phase:'idle'});
 const updateCapture=next=>{captureRef.current=next;setCapture(next);};
 const interrupt=reason=>{if(strapCaptureActive(captureRef.current))updateCapture(interruptStrapCapture(captureRef.current,reason));};
 const acceptState=s=>{if(!s||typeof s.phase!=='string'||!Array.isArray(s.devices)||!alive.current||(Number.isFinite(s.stateVersion)&&Number.isFinite(actual.current.stateVersion)&&s.stateVersion<actual.current.stateVersion))return;
  if(s.phase!=='connected'||s.connectionId!==actual.current.connectionId){seq.current=0;latest.current=null;latestPacket.current=null;setReading(null);interrupt('Sensor disconnected or changed. Restart the full reading.');}
  actual.current=s;setState(s);};
 useEffect(()=>{
  let unsub=[],active=true;alive.current=true;setAvailable(false);
  const packet=p=>{
   const s=actual.current;
   if(!active||s.phase!=='connected'||p?.deviceId!==s.selectedId||p?.connectionId!==s.connectionId||!Number.isSafeInteger(p.sequence)||p.sequence<=seq.current)return;
   // No RR estimates from a skipped receipt. A new observed BPM can still be shown.
   const gap=seq.current!==0&&p.sequence!==seq.current+1;seq.current=p.sequence;
   const now=Date.now();if(!Number.isFinite(p.receivedAt)||p.receivedAt>now+1000||p.receivedAt<now-5000){latest.current=null;latestPacket.current=null;setReading(null);interrupt('Sensor data became stale. Restart the full reading.');return;}
   try{const r=decodeHeartRateMeasurement(p.bytes);const next={bpm:r.bpm,contact:r.contact,rrAvailable:r.rrAvailable&&!gap,receivedAt:p.receivedAt};latest.current=next;latestPacket.current=r.rrAvailable&&!gap&&Number.isFinite(p.receiptMonotonicMs)?p:null;setReading(next);if(strapCaptureActive(captureRef.current))updateCapture(acceptStrapCapturePacket(captureRef.current,p));}catch{latest.current=null;latestPacket.current=null;setReading(null);interrupt('Invalid sensor packet. Restart the full reading.');setNotice('Invalid sensor packet. No reading recorded.');}
  };
  (async()=>{try{for(const [event,handle] of [['state',acceptState],['packet',packet]]){const sub=await sensor.addListener(event,handle);if(!active){await sub.remove();return;}unsub.push(sub);}
   const s=await sensor.status();if(active){acceptState(s);setAvailable(true);}
  }catch{if(active)setNotice('Native sensor bridge unavailable.');}})();
  const expiry=setInterval(()=>{if(latest.current&&Date.now()-latest.current.receivedAt>5000){latest.current=null;latestPacket.current=null;setReading(null);interrupt('Sensor readings stopped. Restart the full reading.');}},1000);
  return()=>{active=false;alive.current=false;latestPacket.current=null;captureRef.current={phase:'idle'};clearInterval(expiry);for(const sub of unsub)void sub.remove();void sensor.close().catch(()=>{});};
 },[sensor]);
 const action=async f=>{setBusy(true);setNotice('');try{const s=await f();if(alive.current)acceptState(s);}catch{if(alive.current)setNotice('Sensor action was not completed. Try disconnecting and scanning again.');}finally{if(alive.current)setBusy(false);}};
 const canScan=available&&!busy&&!state.selectedId&&!state.closing&&!['checking-bluetooth','scanning','disconnecting'].includes(state.phase);
 return <section aria-label="Performance Lab heart-rate diagnostic" style={{marginTop:18}}>
  <Lab>Performance Lab · Heart rate (development)</Lab>
  <Note>Connect your selected Bluetooth heart-rate sensor. This foreground development test shows live readings and checks continuous beat-interval capture. It does not save, upload, calculate a fitness HRV score, change readiness, or recommend training. Locking your phone or leaving this screen stops the connection.</Note>
  <p role="status" style={{color:C.chalk}}>{description[state.phase]||'Sensor status unavailable'}</p>
  <Btn dis={!canScan} s={{width:'100%'}} on={()=>action(()=>sensor.scan())}>FIND HEART-RATE SENSOR</Btn>
  {!state.selectedId&&!state.closing&&state.devices.map(d=><Btn key={d.id} dis={busy} s={{width:'100%',marginTop:8}} on={()=>action(()=>sensor.connect({deviceId:d.id}))}>CONNECT {d.name}</Btn>)}
  {state.phase!=='idle'?<Btn dis={busy} s={{width:'100%',marginTop:8}} on={()=>action(()=>sensor.close())}>DISCONNECT / STOP SCAN</Btn>:null}
  {state.phase==='connected'?<section aria-label="Current sensor measurement"><strong style={{color:C.chalk,fontSize:28}}>{reading?.bpm==null?'No current reading':reading.bpm+' bpm'}</strong><Note>{reading?.contact==='lost'?'Check sensor contact.':reading?.rrAvailable?'Beat intervals detected; HRV quality validation is still required.':'No verified beat intervals available.'}</Note></section>:null}
  {state.phase==='connected'?<section aria-label="Guided strap reference test" style={{marginTop:18}}>
   <Lab>Morning reference capture</Lab>
   <Note>Lie still and breathe normally. First settle for one minute, then keep still for five minutes. This checks whether the strap provides uninterrupted intervals. No HRV or training result is saved.</Note>
   {strapCaptureActive(capture)?<><p role="status">{capture.phase==='settling'?'Settling':'Capturing beat intervals'}: {strapCaptureSecondsRemaining(capture)} seconds remaining</p><Btn s={{width:'100%'}} on={()=>interrupt('Capture cancelled. Start again when ready.')}>CANCEL READING</Btn></>:<Btn dis={!reading?.rrAvailable||!latestPacket.current||busy} s={{width:'100%'}} on={()=>{const p=latestPacket.current;if(p&&Date.now()-p.receivedAt<=5000)updateCapture(startStrapCapture(p));}}>START REFERENCE CAPTURE</Btn>}
   {capture.phase==='captured'?<p role="status">Reference capture complete: {capture.intervalCount} intervals received over {Math.round(capture.recordElapsedMs/1000)} seconds. {capture.contactReported?'Contact reported throughout.':'Contact quality not reported throughout.'} HRV quality is unvalidated; no training value recorded.</p>:null}
  </section>:null}
  {capture.phase==='retake'?<p role="alert">{capture.reason}</p>:null}
  {notice?<p role="alert">{notice}</p>:null}
 </section>;
}
