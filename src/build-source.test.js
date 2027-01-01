import {describe,it,expect} from "vitest";
import {buildSourceCommit} from "../scripts/build-source-commit.mjs";
const source="6481639df32a0bbb24061dd8e79d9185c8f807f3";
const workflow="c3f9cf2b927c9f1eaf8dde028a7cf36fd756069b";
describe("the installed app version identifies its checked-out source",()=>{
  for(const native of [true,false]) it("HEAD wins over unrelated workflow id, native="+native,()=>{
    expect(buildSourceCommit({native,env:{GITHUB_SHA:workflow},readHead:()=>source+"\n"})).toBe(source);
  });
  it("normal checkout without GitHub environment resolves HEAD",()=>expect(buildSourceCommit({native:true,env:{},readHead:()=>source})).toBe(source));
  it("native build fails closed when HEAD is unavailable or invalid",()=>{
    for(const readHead of [()=>{throw Error("no checkout");},()=>"undefined",()=>"",()=>source.slice(0,7)])
      expect(()=>buildSourceCommit({native:true,env:{GITHUB_SHA:workflow},readHead})).toThrow(/exact checked-out/);
  });
  it("non-native archive build can identify an explicit full fallback but never fake a short one",()=>{
    expect(buildSourceCommit({env:{GITHUB_SHA:workflow},readHead:()=>""})).toBe(workflow);
    expect(buildSourceCommit({env:{GITHUB_SHA:"c3f9cf2"},readHead:()=>""})).toBe("");
  });
});
