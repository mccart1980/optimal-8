import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');
it('Watch inactive linked wrist command ends an open set as interrupted before persisting the exact final sequence receipt',()=>{
 const watch=read('ios/App/FighterWatch/FighterWatchApp.swift');
 const receive=watch.slice(watch.indexOf('private func receive(_ dictionary:'),watch.indexOf('private func resendHRAcknowledgement'));
 const end=receive.indexOf('current.requiresPacketReceipt && current.barRequest != nil && bar.running {bar.end(confirmed:false)}');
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

it('phone persists issued and cancelled request identities before command transmission, and Watch supersedes without sealing',()=>{
 const phone=read('ios/App/App/FighterWatchBridgePlugin.swift');
 const request=phone.slice(phone.indexOf('func requestBarSet'),phone.indexOf('func cancelBarSet'));
 const cancel=phone.slice(phone.indexOf('func cancelBarSet'),phone.indexOf('func stop(',phone.indexOf('func cancelBarSet')));
 expect(request).toContain('c.issueBarRequest(link)');expect(request.indexOf('c.issueBarRequest(link)')).toBeLessThan(request.indexOf('self.write(c)'));expect(request.indexOf('self.write(c)')).toBeLessThan(request.indexOf('self.sendCommand()'));
 expect(cancel).toContain('c.cancelBarRequest(request.id,at:self.now)');expect(cancel.indexOf('c.cancelBarRequest')).toBeLessThan(cancel.indexOf('self.write(c)'));
 const watch=read('ios/App/FighterWatch/FighterWatchApp.swift');
 expect(watch).toContain('if incoming.barRequest != nil && bar.running && current.requiresPacketReceipt {bar.end(confirmed:false)}');
 const native=read('ios/App/Shared/FighterWatchPacket.swift');
 expect(native).toContain('private(set) var issuedBarLinks: [FighterBarLink]?');
 expect(native).toContain('guard issued.count<Self.maxIssuedBarLinks');
 expect(native).toContain('guard linkDisposition(link) == .issued');
 expect(native).not.toContain('finishedBeforeCancellation');
 expect(native).toContain('status == .issued && prior.complete==false && set.complete==false && old.sequence>p.sequence');
 expect(native).toContain('retainUnresolved(set,reason:"cancellation-order-unproven")');
 expect(native).toContain('"pendingBarReceipts":linkedBarCapture');
});
