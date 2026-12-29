// Run from either app checkout. This is unsigned, local-only preparation.
// Default 'npm run sync:ios' remains compatible with the existing personal
// build. Use this explicit wrapper for both variants in the proof/sign plan.
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {loadEnv} from "vite";
import {product,productEnvironment,generatedProductConfig} from "./product-identity.mjs";

const root=fileURLToPath(new URL("../",import.meta.url));
const variant=process.argv[2];
const p=product(variant);
const env=productEnvironment(variant,loadEnv("native",root,"VITE_"),process.env);
const npm=process.platform==="win32"?"npm.cmd":"npm";
execFileSync(npm,["run","sync:ios"],{cwd:root,env,stdio:"inherit"});
const configPath=join(root,"ios/App/App/capacitor.config.json");
const config=JSON.parse(readFileSync(configPath,"utf8"));
writeFileSync(configPath,JSON.stringify(generatedProductConfig(config,variant),null,2)+"\n");
const commit=execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim();
const marker=JSON.stringify({variant:p.variant,bundleId:p.phone,commit},null,2)+"\n";
// Mark both copies. A stale cap sync from beta dist cannot accidentally
// pass the personal Xcode preflight even if appId was reset by cap sync.
for(const path of ["dist-native/fighter-product.json","ios/App/App/public/fighter-product.json"]){
  writeFileSync(join(root,path),marker);
}
console.log("Prepared local native bundle:",p.name,p.phone,commit);
