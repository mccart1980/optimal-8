import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PRODUCTS,product,assertOfflineEnvironment,generatedProductConfig,productEnvironment} from "./product-identity.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const p=PRODUCTS.personal,b=PRODUCTS.beta;
const cfg=JSON.parse(read("capacitor.config.json"));
test("the installed personal identity and keychain service remain fixed, beta is distinct",()=>{
 assert.equal(p.phone,"com.optimalfighter.training");
 assert.equal(p.widget,"com.optimalfighter.training.TimerWidget");
 const ids=[p.phone,p.widget,p.watch,p.watchExtension,b.phone,b.widget,b.watch,b.watchExtension];
 assert.equal(new Set(ids).size,ids.length);
 for(const x of [p,b]){
   assert.equal(x.widget,x.phone+".TimerWidget");
   assert.equal(x.watch,x.phone+".watchkitapp");
   assert.equal(x.watchExtension,x.watch+".watchkitextension");
 }
 assert.throws(()=>product("production"));
 assert.throws(()=>product("constructor"));
 const vault=read("ios/App/App/FighterAccountVaultPlugin.swift");
 assert.match(vault,/Bundle\.main\.bundleIdentifier/);
 assert.ok(vault.includes('kSecAttrService as String:"\\(appID).account"'));
 const commerce=read("ios/App/App/FighterCommercePlugin.swift");
 assert.ok(commerce.includes('guard Bundle.main.bundleIdentifier == "'+p.phone+'"'));
 assert.ok(!read("ios/App/App/App.entitlements").includes("keychain-access-groups"));
 assert.ok(!read("ios/App/App/App.entitlements").includes("com.apple.security.application-groups"));
});
test("both Xcode configurations pick explicit profile IDs; beta is not the project default",()=>{
 const xcode=read("ios/App/App.xcodeproj/project.pbxproj");
 const xc=read("ios/DevelopmentBeta.xcconfig");
 for(const [key,k] of [["FIGHTER_PHONE_BUNDLE_ID","phone"],["FIGHTER_WIDGET_BUNDLE_ID","widget"],["FIGHTER_WATCH_BUNDLE_ID","watch"],["FIGHTER_WATCH_EXTENSION_BUNDLE_ID","watchExtension"]]){
   assert.equal(xcode.split(key+" = "+p[k]+";").length-1,2);
   assert.ok(xc.includes(key+" = "+b[k]+"\n"));
 }
 assert.ok(xcode.includes('PRODUCT_BUNDLE_IDENTIFIER = "$(FIGHTER_PHONE_BUNDLE_ID)";'));
 assert.ok(xcode.includes('PRODUCT_BUNDLE_IDENTIFIER = "$(FIGHTER_WIDGET_BUNDLE_ID)";'));
 assert.ok(xcode.includes("Verify local product identity"));
 assert.ok(xcode.includes("verify-sync.py"));
 assert.ok(xc.includes("FIGHTER_PHONE_DISPLAY_NAME = Fighter BETA"));
 assert.ok(xc.includes("FIGHTER_WIDGET_DISPLAY_NAME = Fighter BETA Timer"));
 assert.ok(xc.includes("FIGHTER_WATCH_DISPLAY_NAME = Fighter BETA Watch"));
 assert.ok(read("ios/App/TimerWidget/FighterTimerWidget.swift").includes("FIGHTER BETA"));
});
test("explicit sync retags only generated config; refuses unexpected, stale or remote app",()=>{
 const a=generatedProductConfig(cfg,"personal"),c=generatedProductConfig(cfg,"beta");
 assert.equal(a.appId,p.phone);assert.equal(c.appId,b.phone);
 assert.equal(a.appName,p.name);assert.equal(c.appName,b.name);
 assert.equal(cfg.appId,p.phone);
 for(const invalid of [{...cfg,appId:b.phone},{...cfg,appName:"wrong"},{...cfg,server:{url:"https://example.invalid"}},{...cfg,plugins:{LiveUpdates:{}}}]){
   assert.throws(()=>generatedProductConfig(invalid,"beta"));
 }
});
test("offline builds forbid cloud/account, commerce and dev coach flags",()=>{
 for(const env of [{VITE_FIGHTER_ACCOUNT_ENDPOINT:"https://example.invalid"},{VITE_FIGHTER_STORE_PRODUCTS:"private-product"},{VITE_FIGHTER_COACH_DEV:"true"},{VITE_FIGHTER_ADAPTIVE_DEV:"true"},{VITE_FIGHTER_SYNC_URL:"https://example.invalid"}]){
  assert.throws(()=>assertOfflineEnvironment(env));
 }
 assert.throws(()=>productEnvironment("beta",{VITE_FIGHTER_ACCOUNT_ENDPOINT:"https://example.invalid"},{}));
 assert.doesNotThrow(()=>assertOfflineEnvironment({VITE_FIGHTER_ADAPTIVE_CANDIDATE:"true",VITE_FIGHTER_NATIVE_ATHLETE_BETA:"true",VITE_FIGHTER_COACH_DEV:"false"}));
 assert.equal(productEnvironment("personal",{},{VITE_FIGHTER_PRODUCT_VARIANT:"beta"}).VITE_FIGHTER_PRODUCT_VARIANT,"personal");
 assert.equal(productEnvironment("beta",{},{VITE_FIGHTER_PRODUCT_VARIANT:"personal"}).VITE_FIGHTER_PRODUCT_VARIANT,"beta");
});
