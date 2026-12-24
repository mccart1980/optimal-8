import {test} from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {createLocalAccounts} from "./service.mjs";
import {createAccountAPI} from "../src/account-api.js";
import {createPhysiqueVisionFlow} from "../src/physique-vision.js";
import {photo} from "../vision-dev/test-fixtures.mjs";
import {sanitizeReferenceJPEG} from "../vision-dev/sanitize-reference.mjs";
const stripped=sanitizeReferenceJPEG(photo).photo;
const result={status:"suggestion",primary:"upper",secondary:"chest",direction:"muscle",visibility:"clear"};
const policy={approved:true,version:"test-v1",processor:"Synthetic processor",retention:"Synthetic local-only test.",privacyURL:"https://example.invalid/privacy"};
test("synthetic authenticated HTTP test exercises reference consent through account API and enforces quota; no photo persisted",async()=>{
 let count=0;
 const service=createLocalAccounts({encryptionKey:randomBytes(32),syntheticVision:{policy,adults:["adult@example.invalid"],analyze:async x=>{assert.equal(x,stripped);count++;return result}}});
 try{
  const endpoint=await service.start(),api=createAccountAPI({endpoint,allowLoopback:true});
  const a=await api.register("adult@example.invalid","synthetic password here"),b=await api.register("minor@example.invalid","synthetic password here");
  const flow=createPhysiqueVisionFlow({policy,request:request=>api.analyzeReference(a.token,request)});
  await assert.rejects(flow.analyse(photo,"missing"));assert.equal(count,0);
  const body={photo,consent:true,policyVersion:"test-v1"};
  await assert.rejects(api.analyzeReference(b.token,body),e=>e.status===403);assert.equal(count,0);
  await assert.rejects(api.analyzeReference(a.token,{...body,consent:false}));assert.equal(count,0);
  assert.deepEqual((await flow.analyse(photo,await flow.consent(photo,true))).focus,["upper","chest"]);
  assert.deepEqual((await flow.analyse(photo,await flow.consent(photo,true))).focus,["upper","chest"]);
  await assert.rejects(flow.analyse(photo,await flow.consent(photo,true)),e=>e.status===429);assert.equal(count,2);
  assert.deepEqual(await api.getBackup(a.token),{revision:0,updatedAt:null,snapshot:null});
  await api.logout(a.token);await assert.rejects(api.analyzeReference(a.token,body),e=>e.status===401);assert.equal(count,2);
 }finally{await service.close()}
});
