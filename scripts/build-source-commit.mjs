import { execFileSync } from "node:child_process";

// A signing job can be dispatched from a different branch than the app it
// checks out. GITHUB_SHA identifies the workflow event, not necessarily the
// application's source. A native build must have a verifiable checkout.
const hash = /^[a-f0-9]{40}$/i;
export function buildSourceCommit({native=false, env=process.env,
  readHead=()=>execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]})}={}) {
  try {
    const head=String(readHead()).trim().toLowerCase();
    if(hash.test(head)) return head;
  } catch {}
  if(native) throw Error("Native build requires the exact checked-out source commit.");
  const fallback=String(env.GITHUB_SHA??"").trim().toLowerCase();
  return hash.test(fallback)?fallback:"";
}
