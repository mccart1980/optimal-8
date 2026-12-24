import {test} from "node:test";
import assert from "node:assert/strict";
import {createPhysiqueVisionFlow,referenceSuggestion,referenceJPEG} from "../src/physique-vision.js";
import {createOpenAIReferenceAnalyzer,createReferenceSuggestionHandler} from "./openai-reference.mjs";
import {photo} from "./test-fixtures.mjs";
import {sanitizeReferenceJPEG} from "./sanitize-reference.mjs";
const stripped=sanitizeReferenceJPEG(photo).photo;
const different="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQACAAH/2Q==";
const policy={approved:true,version:"synthetic-v1",processor:"Synthetic processor",retention:"Synthetic proof only; zero external requests.",privacyURL:"https://example.invalid/privacy"};
const response={status:"suggestion",primary:"upper",secondary:"chest",direction:"muscle",visibility:"clear"};
test("no request without per-photo one-use consent, never transmits athlete profile",async()=>{
 let hits=0,now=1;
 const f=createPhysiqueVisionFlow({policy,now:()=>now,request:async body=>{hits++;assert.deepEqual(body,{photo,policyVersion:"synthetic-v1",consent:true});return response}});
 await assert.rejects(f.analyse(photo,"bad"));assert.equal(hits,0);
 await assert.rejects(f.consent(photo,false));assert.equal(hits,0);
 let id=await f.consent(photo,true);await assert.rejects(f.analyse(different,id));assert.equal(hits,0);
 id=await f.consent(photo,true);now+=300001;await assert.rejects(f.analyse(photo,id));assert.equal(hits,0);
 id=await f.consent(photo,true);assert.deepEqual((await f.analyse(photo,id)).focus,["upper","chest"]);assert.equal(hits,1);
 await assert.rejects(f.analyse(photo,id));assert.equal(hits,1);
 assert.throws(()=>referenceSuggestion({...response,calories:1800}));assert.throws(()=>referenceSuggestion({...response,primary:"bodyfat12"}));
 assert.deepEqual(referenceSuggestion({...response,status:"uncertain"}),{status:"uncertain",focus:[],direction:null});
 assert.throws(()=>referenceJPEG("https://example.invalid/person.jpg"));
});
test("provider adapter sends one bounded synthetic image and strict JSON, handles refusal without storing result",async()=>{
 assert.throws(()=>createOpenAIReferenceAnalyzer({apiKey:"test",model:"gpt-5.4-mini"}));
 let body;
 const f=createOpenAIReferenceAnalyzer({approved:true,apiKey:"synthetic-secret",model:"gpt-5.4-mini",fetcher:async(url,request)=>{
  assert.equal(url,"https://api.openai.com/v1/responses");assert.equal(request.redirect,"error");body=JSON.parse(request.body);
  return {ok:true,json:async()=>({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(response)}]}]})}
 }});
 assert.deepEqual(await f(photo),response);assert.equal(body.store,false);assert.equal(body.max_output_tokens,400);
 assert.equal(body.text.format.strict,true);assert.equal(body.input[1].content[0].image_url,stripped);
 assert.equal(body.input[1].content.length,1);assert.ok(!JSON.stringify(body).includes("synthetic-secret"));
 const refuse=createOpenAIReferenceAnalyzer({approved:true,apiKey:"test",model:"gpt-5.4-mini",fetcher:async()=>({ok:true,json:async()=>({status:"completed",output:[{type:"message",content:[{type:"refusal",refusal:"sensitive"}]}]})})});
 await assert.rejects(refuse(photo),/cannot be interpreted/);
});
test("server requires authenticated adult account, current consent and a separate quota before provider use",async()=>{
 let spend=0,calls=0;
 const handler=createReferenceSuggestionHandler({policy,authenticate:async auth=>auth==="adult"?{id:"synthetic",adultConfirmed:true}:auth==="minor"?{id:"another",adultConfirmed:false}:null,
  debitQuota:async id=>{assert.equal(id,"synthetic");return ++spend<=1},analyze:async img=>{calls++;assert.equal(img,stripped);return response}});
 const body={photo,consent:true,policyVersion:"synthetic-v1"};
 await assert.rejects(handler({authorization:"minor",body}));await assert.rejects(handler({authorization:"bad",body}));
 await assert.rejects(handler({authorization:"adult",body:{...body,consent:false}}));
 await assert.rejects(handler({authorization:"adult",body:{...body,athleteWeight:80}}));assert.equal(spend,0);assert.equal(calls,0);
 assert.deepEqual(await handler({authorization:"adult",body}),response);assert.equal(calls,1);
 await assert.rejects(handler({authorization:"adult",body}),/limit/);assert.equal(calls,1);
});

test("server strips metadata and rejects excessive dimensions, appended bytes and invalid segments before quota/provider",()=>{
 const b=Buffer.from(photo.slice(23),"base64"),app1=Buffer.from([255,225,0,10,69,120,105,102,0,0,88,89]);
 const tagged="data:image/jpeg;base64,"+Buffer.concat([b.subarray(0,2),app1,b.subarray(2)]).toString("base64");
 const result=sanitizeReferenceJPEG(tagged);assert.equal(result.width,32);assert.equal(result.height,16);assert.equal(result.photo,stripped);assert.equal(sanitizeReferenceJPEG(result.photo).photo,result.photo);
 const huge=Buffer.from(b),i=huge.indexOf(Buffer.from([255,192]));assert.ok(i>0);huge.writeUInt16BE(5000,i+7);
 assert.throws(()=>sanitizeReferenceJPEG("data:image/jpeg;base64,"+huge.toString("base64")),/safely prepared/);
 assert.throws(()=>sanitizeReferenceJPEG("data:image/jpeg;base64,"+Buffer.concat([b,Buffer.from([1,2,255,217])]).toString("base64")),/safely prepared/);
 assert.throws(()=>sanitizeReferenceJPEG("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q=="),/safely prepared/);
});
