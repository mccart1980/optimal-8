// One deliberate live reference test, NOT a deployment or bulk runner.
// No key in arguments or output. Never run until Ian has approved real use,
// the processor terms and the test image (non-personal synthetic by choice).
import {readFile,stat} from "node:fs/promises";
import {sanitizeReferenceJPEG} from "./sanitize-reference.mjs";
import {referenceSuggestion} from "../src/physique-vision.js";
import {createOpenAIReferenceAnalyzer} from "./openai-reference.mjs";
const [, ,flag,path]=process.argv;
if(process.env.FIGHTER_LIVE_VISION_TEST_APPROVED!=="yes"||flag!=="--approved-test-reference"||!path||process.argv.length!==4||!process.env.OPENAI_API_KEY){
 console.error("No live request made. Explicit approval, one approved reference JPEG, and securely supplied OPENAI_API_KEY are required.");process.exitCode=2;
}else{
 try{
  const info=await stat(path);if(!info.isFile()||info.size>450000)throw Error("Choose a downsized JPEG no larger than 450 KB.");
  const image=sanitizeReferenceJPEG("data:image/jpeg;base64,"+(await readFile(path)).toString("base64"));
  let usage=null;
  const analyze=createOpenAIReferenceAnalyzer({approved:true,apiKey:process.env.OPENAI_API_KEY,model:"gpt-5.4-mini-2026-03-17",onUsage:u=>{usage=u}});
  const result=referenceSuggestion(await analyze(image.photo));
  // Allowlisted enums and token counts only, never external model text, key,
  // path, image or any profile data. No automatic retry or second request.
  console.log(JSON.stringify({model:"gpt-5.4-mini-2026-03-17",image:{width:image.width,height:image.height},result,usage}));
 }catch{
  console.error("Live test did not produce a valid suggestion. Review configuration or request acceptance; no retry was sent.");process.exitCode=1;
 }
}
