import {describe,it,expect} from "vitest";
import {createNativeStorage} from "./native-storage.js";

function device(initial={}) {
  let disk={...initial}, fail=false;
  return {
    snapshot:()=>({...disk}),
    interrupt:()=>{fail=true},
    bridge:{async write({values={},remove=[]}) {
      const next={...disk,...values};
      for (const k of remove) delete next[k];
      if (fail) {fail=false;throw Error("interrupted write")}
      disk=next;
    }},
  };
}
describe("native record transactions",()=>{
  const backup={
    "o8s-settings":JSON.stringify({colours:"silver",program:"fighter",start:"2026-12-21"}),
    "o8s-log":JSON.stringify({"mSw1-mon-squat":{sets:[{ok:true,w:"100",r:"5",loggedAt:1797890000000}]}}),
    "o8s-notes":JSON.stringify({synthetic:"A training memo"}),
    "o8s-ready":JSON.stringify({synthetic:"G"}),
    "o8s-photos":JSON.stringify({synthetic:"placeholder"}),
    "o8s-maxhist":JSON.stringify([{d:"2026-12-21",k:"squat",w:120}]),
  };
  it("restores a browser-style backup, then reopens the exact native values offline",async()=>{
    const d=device(), a=createNativeStorage(d.bridge,d.snapshot());
    await a.setMany(backup);
    const b=createNativeStorage(d.bridge,d.snapshot());
    expect((await b.list("o8s-")).keys.sort()).toEqual(Object.keys(backup).sort());
    for(const [k,v] of Object.entries(backup)) expect((await b.get(k)).value).toBe(v);
  });
  it("failed restore leaves the original snapshot intact on disk and in the adapter; later writes still work",async()=>{
    const d=device(backup), a=createNativeStorage(d.bridge,d.snapshot());
    d.interrupt();
    await expect(a.setMany({"o8s-log":"{}","o8s-notes":"{}","o8s-photos":"{}"})).rejects.toThrow("interrupted write");
    expect(d.snapshot()).toEqual(backup);
    expect((await a.get("o8s-log")).value).toBe(backup["o8s-log"]);
    await a.set("o8s-notes","{}");
    expect(d.snapshot()["o8s-notes"]).toBe("{}");
  });
  it("serialises rapid writes and deletes without losing another key",async()=>{
    const d=device(),a=createNativeStorage(d.bridge,d.snapshot());
    await Promise.all([a.set("o8s-log","one"),a.set("o8s-notes","two"),a.set("o8s-log","three"),a.delete("o8s-notes")]);
    expect(d.snapshot()).toEqual({"o8s-log":"three"});
    expect(await a.get("o8s-notes")).toBeNull();
  });
});

it("serializes compare-and-set with all native restores and deletes",async()=>{
 const d=device({key:"old"}),a=createNativeStorage(d.bridge,d.snapshot());
 const restore=a.setMany({key:"restored",other:"unchanged"});
 const stale=a.compareAndSet("key","old","stale");
 await restore;await expect(stale).rejects.toThrow(/changed/);
 expect(d.snapshot()).toEqual({key:"restored",other:"unchanged"});
 await a.compareAndSet("key","restored","new");expect(d.snapshot().key).toBe("new");
 await a.delete("key");await expect(a.compareAndSet("key","new","no")).rejects.toThrow(/changed/);
 await a.compareAndSet("key",null,"first");expect(d.snapshot().key).toBe("first");
});
