import {it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import fixture from '../accounts-dev/coach-full-manifests.json';
import {verifiedCoachManifest} from './coach-manifest-contract.js';
it('validates the exact full adaptive manifest and rejects an altered projection',()=>{
 for(const p of fixture.plans){
  const full=verifiedCoachManifest(p);expect(full.sessions).toHaveLength(p.days.length*12);
  expect(createHash('sha256').update(JSON.stringify(full.manifest)).digest('hex')).toBe(p.manifestSha256);
  const bad=structuredClone(full);bad.sessions[0].blocks[0].minutes=1;expect(()=>verifiedCoachManifest(bad)).toThrow();
  expect(()=>verifiedCoachManifest({...p,manifest:null})).toThrow();
 }
});
it('provides the full assigned version, all sessions and original workout dose for review',()=>{
 const p=verifiedCoachManifest(fixture.plans[1]);const s=p.sessions.find(x=>x.blocks.some(b=>b.intervals));expect(s.warmUpMinutes).toBeGreaterThan(0);expect(s.coolDownMinutes).toBeGreaterThan(0);expect(s.blocks.find(b=>b.intervals).effort.method).toBe('rpe');
});
