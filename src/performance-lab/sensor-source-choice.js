// Independent chosen channels. A disconnected source cannot trigger an
// automatic substitution or accidentally blend heart-rate and motion data.
const hrSources=['none','chest-strap','apple-watch'];
const motionSources=['none','apple-watch','iphone-motion'];
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
export function performanceSourceSelection({heartRate='none',motion='none'}={}){
 if(!hrSources.includes(heartRate)||!motionSources.includes(motion))throw Error('Choose a supported heart-rate and motion source.');
 return {heartRate,motion};
}
export function acceptChosenHeartRate(selection,activeConnection,sample){
 const pick=performanceSourceSelection(selection);
 if(pick.heartRate==='none'||!activeConnection||!sample||activeConnection.status!=='connected'||activeConnection.sourceKind!==pick.heartRate||
    sample.sourceKind!==pick.heartRate||!nonempty(activeConnection.connectionId)||sample.connectionId!==activeConnection.connectionId||
    !nonempty(activeConnection.deviceId)||sample.deviceId!==activeConnection.deviceId||!Number.isFinite(sample.bpm)||sample.bpm<=0)return null;
 return {bpm:sample.bpm,sourceKind:sample.sourceKind,deviceId:sample.deviceId,connectionId:sample.connectionId};
}
export function acceptChosenMotion(selection,activeConnection,sample){
 const pick=performanceSourceSelection(selection);
 if(pick.motion==='none'||!activeConnection||!sample||activeConnection.status!=='connected'||activeConnection.sourceKind!==pick.motion||sample.sourceKind!==pick.motion||
    !nonempty(activeConnection.connectionId)||sample.connectionId!==activeConnection.connectionId||!nonempty(activeConnection.deviceId)||sample.deviceId!==activeConnection.deviceId||
    !Number.isFinite(sample.timestampMs)||!Array.isArray(sample.acceleration)||sample.acceleration.length!==3||sample.acceleration.some(v=>!Number.isFinite(v)))return null;
 // This is a candidate motion sample only, not a valid bar-speed result.
 return {sourceKind:sample.sourceKind,deviceId:sample.deviceId,connectionId:sample.connectionId,timestampMs:sample.timestampMs,acceleration:[...sample.acceleration],compareOnly:true};
}
