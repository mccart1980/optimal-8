// A deliberately narrow reference-image suggestion contract. No real endpoint
// is enabled by the offline app. The athlete's own profile/health data never
// forms the request, and the model cannot prescribe calories or workouts.
export const FOCUS_IDS=Object.freeze(["upper","chest","core","lower","none"]);
export const VISION_SCHEMA={
 type:"object",additionalProperties:false,
 properties:{
  status:{type:"string",enum:["suggestion","uncertain"]},
  primary:{type:"string",enum:FOCUS_IDS},
  secondary:{type:"string",enum:FOCUS_IDS},
  direction:{type:"string",enum:["muscle","performance","uncertain"]},
  visibility:{type:"string",enum:["clear","limited","not_suitable"]}
 },
 required:["status","primary","secondary","direction","visibility"]
};
export const referencePolicy=p=>{
 if(!p||typeof p!=="object"||p.approved!==true||typeof p.version!=="string"||!/^[-a-zA-Z0-9_.]{1,64}$/.test(p.version)||
   typeof p.processor!=="string"||p.processor.trim().length<2||p.processor.length>120||
   typeof p.retention!=="string"||p.retention.trim().length<10||p.retention.length>800||
   typeof p.privacyURL!=="string")throw Error("Photo analysis is not configured.");
 let link;try{link=new URL(p.privacyURL)}catch{throw Error("Photo analysis is not configured.")}
 if(link.protocol!=="https:"||link.username||link.password)throw Error("Photo analysis is not configured.");
 return {version:p.version,processor:p.processor,retention:p.retention,privacyURL:link.href};
};
export function referenceJPEG(v){
 // Bounded local JPEG produced by the app's decode/resize step. Never accept
 // an external image URL or additional files.
 if(typeof v!=="string"||v.length<32||v.length>600000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))throw Error("Choose a supported private reference photo.");
 const b=v.slice(23);
 if(b.length%4!==0)throw Error("Invalid reference image.");
 try{const bytes=atob(b);if(bytes.charCodeAt(0)!==255||bytes.charCodeAt(1)!==216||bytes.charCodeAt(bytes.length-2)!==255||bytes.charCodeAt(bytes.length-1)!==217)throw Error()}catch{throw Error("Invalid reference image.");}
 return v;
}
export function referenceSuggestion(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).sort().join(",")!==Object.keys(VISION_SCHEMA.properties).sort().join(","))throw Error("The reference could not be interpreted safely.");
 for(const [key,schema] of Object.entries(VISION_SCHEMA.properties))if(typeof raw[key]!=="string"||!schema.enum.includes(raw[key]))throw Error("The reference could not be interpreted safely.");
 if(raw.status==="uncertain"||raw.visibility==="not_suitable"||raw.primary==="none")return {status:"uncertain",focus:[],direction:null};
 const focus=[...new Set([raw.primary,raw.secondary])].filter(x=>x!=="none");
 return {status:"suggestion",focus,direction:raw.direction==="uncertain"?null:raw.direction,visibility:raw.visibility};
}
async function hashPhoto(photo){
 const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(referenceJPEG(photo)));
 return [...new Uint8Array(buf)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
// Construct only when a specific approved policy and authenticated transport
// exist. Consent is per photo, per attempt, device-memory-only and expires.
export function createPhysiqueVisionFlow({policy,request,now=Date.now}={}){
 if(typeof request!=="function")throw Error("Photo analysis is not configured.");
 const disclosure=referencePolicy(policy),issued=new Map();
 return {
  disclosure,
  async consent(photo,agreed){
   if(agreed!==true)throw Error("Choose whether to send this photo first.");
   const h=await hashPhoto(photo),id=crypto.randomUUID();
   for(const [k,v] of issued)if(v.until<=now())issued.delete(k);
   issued.clear(); // only the currently selected, explicitly agreed image
   issued.set(id,{hash:h,until:now()+5*60*1000});
   return id;
  },
  async analyse(photo,id){
   const c=issued.get(id);issued.delete(id);
   if(!c||c.until<=now()||c.hash!==await hashPhoto(photo))throw Error("Confirm the selected photo again before sending it.");
   // No account ID, weight, age, gender, diagnosis, or progress history in the body.
   const raw=await request({photo:referenceJPEG(photo),policyVersion:disclosure.version,consent:true});
   return referenceSuggestion(raw);
  },
  revoke(){issued.clear();}
 };
}
