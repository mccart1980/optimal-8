import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');
it('Watch inactive linked wrist command ends an open set as interrupted before persisting the exact final sequence receipt',()=>{
 const watch=read('ios/App/FighterWatch/FighterWatchApp.swift');
 const receive=watch.slice(watch.indexOf('private func receive(_ dictionary:'),watch.indexOf('private func resendHRAcknowledgement'));
 const end=receive.indexOf('current.mode == .wristMotion && current.requiresPacketReceipt && bar.running {bar.end(confirmed:false)}');
 const stop=receive.indexOf('command=incoming',end);
 const ack=receive.indexOf('if incoming.requiresPacketReceipt',stop);
 expect(end).toBeGreaterThan(-1);expect(stop).toBeGreaterThan(end);expect(ack).toBeGreaterThan(stop);
 expect(receive.slice(ack)).toContain('defaults.set(sequence,forKey:"FighterWatch.hrAckSequence")');
 expect(watch).toContain('guard incoming.requiresPacketReceipt,!incoming.active');
 expect(watch).toContain('defaults.string(forKey:"FighterWatch.hrAckSession")==incoming.sessionId.uuidString');
});
it('native phone retries only stopped matching receipt owners, persists real ACK, and routes tails without appending readings',()=>{
 const phone=read('ios/App/App/FighterWatchBridgePlugin.swift');
 expect(phone).toContain('!c.active,c.requiresPacketReceipt,c.sessionId.uuidString.caseInsensitiveCompare');
 expect(phone).toContain('c.acknowledgeHRTransfer(ack)');
 const tail=phone.indexOf('if c.notePostStopReceipt(p,now:self.now)');
 const ingest=phone.indexOf('if c.ingest(p,now:self.now)',tail);
 const discarded=phone.indexOf('else if c.noteDiscardedBarReceipt(p,now:self.now)',ingest);
 expect(tail).toBeGreaterThan(-1);expect(ingest).toBeGreaterThan(tail);expect(discarded).toBeGreaterThan(ingest);
 expect(phone).toContain('call.getBool("requireTransferComplete")==true && !c.transferComplete');
 const capture=read('ios/App/Shared/FighterWatchPacket.swift');
 expect(capture).toContain('mode == .heartRate || (mode == .wristMotion && workoutId != nil)');
 expect(capture).toContain('mode == .heartRate || (mode == .wristMotion && standaloneBarValidation == false)');
 expect(capture).toContain('return command.active && command.mode == .wristMotion && command.standaloneBarValidation==true');
});
