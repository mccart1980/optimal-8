import Foundation
import UIKit
import CoreBluetooth
import Capacitor

// Development-only foreground diagnostic and explicit bounded workout proof.
// One selected peripheral; transient samples, never stored or logged. Only the
// user-started workout proof can keep its connection across background/exit.
@objc(FighterHeartRatePlugin)
public final class FighterHeartRatePlugin: CAPPlugin, CAPBridgedPlugin, CBCentralManagerDelegate, CBPeripheralDelegate {
    public let identifier = "FighterHeartRatePlugin"
    public let jsName = "FighterHeartRate"
    public let pluginMethods:[CAPPluginMethod] = [
        CAPPluginMethod(name:"scan",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"connect",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"close",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"status",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"clockAnchor",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"releaseDiagnostic",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"startWorkoutProof",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"startWorkoutCapture",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"endWorkoutCapture",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"workoutResult",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"workoutTimerWindow",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"acknowledgeWorkout",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"discardInvalidCheckpoint",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"clearCapture",returnType:CAPPluginReturnPromise)
    ]
    private let service = CBUUID(string:"180D")
    private let measurement = CBUUID(string:"2A37")
    private var manager:CBCentralManager?
    private var found:[UUID:CBPeripheral] = [:]
    private var names:[UUID:String] = [:]
    private var selected:CBPeripheral?
    private var closing:CBPeripheral?
    private var stateVersion = 0
    private var generation:String?
    private var phase = "idle"
    private var wantsScan = false
    private var autoTarget:UUID?
    private var morningAutoTarget=false
    private let rememberedMorningDeviceKey = "fighter-private-morning-hr-device-v1"
    private let rememberedWorkoutDeviceKey = "fighter-private-workout-hr-device-v1"
    private var sequence = 0
    private var limit:DispatchWorkItem?
    private var foregroundObserver:NSObjectProtocol?
    private var foregroundReturnObserver:NSObjectProtocol?
    private var workoutProof:FighterWorkoutHeartRateProof?
    private var workoutDeadline:DispatchWorkItem?
    private var checkpointLoaded=false
    private var checkpointFault=false
    private var checkpointOwner:String?
    private var lastCheckpointMs = -Double.infinity
    private func checkpointDisk()throws->FighterStrapCheckpointDisk {
        let root=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
        var dir=root.appendingPathComponent("FighterStrapPendingReceipt",isDirectory:true)
        try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
        var values=URLResourceValues();values.isExcludedFromBackup=true;try dir.setResourceValues(values)
        return .init(file:dir.appendingPathComponent("linked-v1.json"))
    }
    private func restoreCheckpointIfNeeded(){
        guard !checkpointLoaded,workoutProof==nil else{return}
        do{
            if let saved=try checkpointDisk().load(){
                guard let restored=FighterWorkoutHeartRateProof.recover(saved) else{throw CocoaError(.fileReadCorruptFile)}
                workoutProof=restored;checkpointOwner=saved.sessionId
            }
            checkpointLoaded=true;checkpointFault=false
        }catch{checkpointFault=true}
    }
    @discardableResult private func persistCheckpoint(force:Bool=false)->Bool {
        guard let proof=workoutProof,proof.workoutID != nil else{return true}
        let now=nowMs()
        guard force || now-lastCheckpointMs>=10_000 else{return !checkpointFault}
        // Throttle even a failing write; stop/explicit transitions retry.
        lastCheckpointMs=now
        guard let c=proof.checkpoint(now:now) else{checkpointFault=true;return false}
        do{try checkpointDisk().save(c);checkpointOwner=c.sessionId;checkpointLoaded=true;checkpointFault=false;return true}
        catch{checkpointFault=true;return false}
    }
    private func clearCheckpoint(for session:String?=nil)throws {
        let disk=try checkpointDisk()
        if let session {
            // Readable mismatched ownership never gets deleted. If an atomic
            // file later became corrupt, only the exact known in-memory
            // receipt just acknowledged may clear its own checkpoint.
            let saved:FighterStrapCheckpoint?
            do{saved=try disk.load()}
            catch{if checkpointOwner != session {throw error};saved=nil}
            if let saved,saved.sessionId != session {throw CocoaError(.fileWriteUnknown)}
        }
        try disk.clear()
        checkpointOwner=nil;checkpointLoaded=true;checkpointFault=false
    }
    // systemUptime stops while a locked phone sleeps between beats, which would shorten the workout and hide real gaps.
    // This clock keeps counting through sleep and cannot be moved by changing the phone's date or time.
    private func nowMs()->Double { Double(clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW))/1_000_000 }
    private var workoutActive:Bool { workoutProof?.active == true }
    private func finishWorkoutProof(_ reason:String) {
        workoutDeadline?.cancel();workoutDeadline=nil
        if workoutActive { workoutProof?.finish(now:nowMs(),reason:reason) }
        persistCheckpoint(force:true)
    }
    private func enforceWorkoutDeadline() {
        if workoutActive, let proof=workoutProof, nowMs()>=proof.deadlineMs { closeNow("time-limit") }
    }
    private func snapshot()->[String:Any] {
        ["phase":phase,"stateVersion":stateVersion,"closing":closing != nil,"checkpointFault":checkpointFault,
         "workoutProof":workoutProof.map { $0.snapshot(now:nowMs()) as Any } ?? NSNull(),"devices":found.keys.map { id in ["id":id.uuidString,"name":names[id] ?? "Heart-rate sensor"] }.sorted { ($0["name"] ?? "") < ($1["name"] ?? "") },
         "rememberedWorkoutDevice":UserDefaults.standard.string(forKey:rememberedWorkoutDeviceKey) != nil,
         "rememberedMorningDevice":UserDefaults.standard.string(forKey:rememberedMorningDeviceKey) != nil,
         "selectedId":selected.map { $0.identifier.uuidString as Any } ?? NSNull(),
         "connectionId":generation.map { $0 as Any } ?? NSNull()]
    }
    private func publish() { stateVersion+=1; notifyListeners("state",data:snapshot()) }
    private func cancelLimit() { limit?.cancel(); limit=nil }
    private func scheduleLimit(_ seconds:Double,_ action:@escaping()->Void) {
        cancelLimit()
        let item=DispatchWorkItem(block:action)
        limit=item
        DispatchQueue.main.asyncAfter(deadline:.now()+seconds,execute:item)
    }
    private func closeNow(_ reason:String = "stopped") {
        finishWorkoutProof(reason)
        cancelLimit()
        wantsScan=false;autoTarget=nil;morningAutoTarget=false
        manager?.stopScan()
        if let device=selected {
            // Cancel notifications before discarding the selected source.
            for s in device.services ?? [] {
                for characteristic in s.characteristics ?? [] where characteristic.uuid==measurement && characteristic.isNotifying {
                    device.setNotifyValue(false,for:characteristic)
                }
            }
            device.delegate=nil
            if manager?.state == .poweredOn && device.state != .disconnected {
                closing=device;manager?.cancelPeripheralConnection(device)
                // Cancelling a connection that was still being looked for may bring no reply. Never leave the
                // athlete unable to scan again because of it.
                DispatchQueue.main.asyncAfter(deadline:.now()+3) { [weak self] in
                    guard let self=self,self.closing===device else{return}
                    _ = self.finishClosing(device)
                }
            }
        }
        selected=nil; generation=nil; found.removeAll(); names.removeAll(); sequence=0; phase=closing==nil ? "idle":"disconnecting"
        publish()
    }
    @objc public func scan(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.restoreCheckpointIfNeeded()
            guard !self.checkpointFault else{call.reject("Pending workout storage unavailable. Check or discard the private pending capture first.");return}
            guard UIApplication.shared.applicationState == .active else { call.reject("Open Fighter to look for a sensor."); return }
            guard self.selected==nil,self.closing==nil,self.workoutProof==nil else { call.reject("Disconnect or save/discard the current sensor capture first."); return }
            self.cancelLimit();self.found.removeAll();self.names.removeAll();self.wantsScan=true
            self.morningAutoTarget=call.getBool("rememberedMorningDevice")==true
            if self.morningAutoTarget || call.getBool("rememberedWorkoutDevice")==true {
                let key=self.morningAutoTarget ? self.rememberedMorningDeviceKey : self.rememberedWorkoutDeviceKey
                guard let raw=UserDefaults.standard.string(forKey:key),let id=UUID(uuidString:raw) else{self.wantsScan=false;call.reject("Choose a strap in Fighter first.");return}
                self.autoTarget=id
            }else{self.autoTarget=nil}
            self.phase="checking-bluetooth";self.publish()
            if self.foregroundObserver==nil {
                self.foregroundObserver=NotificationCenter.default.addObserver(forName:UIApplication.didEnterBackgroundNotification,object:nil,queue:.main) { [weak self] _ in
                    guard let self=self else{return}
                    self.enforceWorkoutDeadline()
                    if self.workoutActive {self.persistCheckpoint(force:true)}
                    else { self.closeNow() }
                }
                self.foregroundReturnObserver=NotificationCenter.default.addObserver(forName:UIApplication.didBecomeActiveNotification,object:nil,queue:.main) { [weak self] _ in
                    self?.enforceWorkoutDeadline(); self?.publish()
                }
            }
            if self.manager==nil {self.manager=CBCentralManager(delegate:self,queue:.main)}
            else if let manager=self.manager {self.centralManagerDidUpdateState(manager)}
            call.resolve(self.snapshot())
        }
    }
    // Clock-only bridge, no Bluetooth access: a monotonic clock that includes device sleep
    // can distinguish a real suspended timer from a wall-clock jump.
    @objc public func clockAnchor(_ call:CAPPluginCall) {
        call.resolve(["wallMs":Date().timeIntervalSince1970*1000,"continuousMs":self.nowMs()])
    }
    @objc public func status(_ call:CAPPluginCall) { DispatchQueue.main.async {self.restoreCheckpointIfNeeded();self.enforceWorkoutDeadline();call.resolve(self.snapshot())} }
    @objc public func close(_ call:CAPPluginCall) {DispatchQueue.main.async {self.restoreCheckpointIfNeeded();self.closeNow();call.resolve(self.snapshot())}}
    @objc public func releaseDiagnostic(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.enforceWorkoutDeadline()
            self.restoreCheckpointIfNeeded()
            if !self.workoutActive && (self.autoTarget==nil || self.morningAutoTarget) {self.closeNow()}
            call.resolve(self.snapshot())
        }
    }
    @objc public func startWorkoutProof(_ call:CAPPluginCall) { startWorkoutCapture(call) }
    @objc public func startWorkoutCapture(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.restoreCheckpointIfNeeded()
            guard !self.checkpointFault,UIApplication.shared.applicationState == .active, self.workoutProof == nil,
                  self.phase == "connected",let device=self.selected,self.generation != nil else {
                call.reject("Connect the selected sensor in Fighter first.");return
            }
            let workoutId=call.getString("workoutId"), profileGeneration=call.getString("profileGeneration"), max=call.getInt("confirmedMaxBpm")
            guard (workoutId?.count ?? 0)<=300,(profileGeneration?.count ?? 0)<=128,max.map({(40...250).contains($0)}) ?? true else{call.reject("Invalid workout-capture details.");return}
            if call.getBool("rememberWorkoutDevice")==true,workoutId != nil {UserDefaults.standard.set(device.identifier.uuidString,forKey:self.rememberedWorkoutDeviceKey)}
            self.autoTarget=nil
            self.workoutProof=FighterWorkoutHeartRateProof(sessionID:UUID().uuidString,deviceID:device.identifier.uuidString,startMs:self.nowMs(),workoutID:workoutId,confirmedMaxBpm:max,profileGeneration:profileGeneration)
            if !self.persistCheckpoint(force:true) {
                self.workoutProof=nil;self.checkpointLoaded=false
                call.reject("Could not protect the private linked workout capture.");return
            }
            let id=self.workoutProof?.sessionID
            let deadline=DispatchWorkItem { [weak self] in
                guard let self=self,self.workoutActive,self.workoutProof?.sessionID==id else{return}
                self.closeNow("time-limit")
            }
            self.workoutDeadline=deadline
            DispatchQueue.main.asyncAfter(deadline:.now()+14_400,execute:deadline)
            self.publish();call.resolve(self.snapshot())
        }
    }
    @objc public func endWorkoutCapture(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.enforceWorkoutDeadline()
            self.restoreCheckpointIfNeeded()
            if let expected=call.getString("workoutId"),self.workoutProof?.workoutID != expected {call.reject("This capture belongs to another workout.");return}
            if self.workoutActive {self.closeNow("ended-by-athlete")}
            call.resolve(self.snapshot())
        }
    }
    @objc public func workoutTimerWindow(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.enforceWorkoutDeadline()
            self.restoreCheckpointIfNeeded()
            guard let workout=call.getString("workoutId"),let proof=self.workoutProof,proof.workoutID==workout,
                  let start=call.getDouble("startMs"),let end=call.getDouble("endMs"),
                  let result=proof.timerWindow(start:start,end:end,now:self.nowMs()) else {
                call.reject("No verified samples for this timer.");return
            }
            call.resolve(result)
        }
    }
    @objc public func workoutResult(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.enforceWorkoutDeadline()
            self.restoreCheckpointIfNeeded()
            guard let result=self.workoutProof?.result(now:self.nowMs()) else {call.reject("Stop the workout capture first.");return}
            call.resolve(result)
        }
    }
    @objc public func acknowledgeWorkout(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.restoreCheckpointIfNeeded()
            guard let expected=call.getString("sessionId"),let workout=self.workoutProof,!workout.active,workout.sessionID==expected else {call.reject("The reading changed. Check it again.");return}
            if workout.workoutID != nil {
                do{try self.clearCheckpoint(for:expected)}catch{self.checkpointFault=true;call.reject("Private pending capture could not clear. Keep the saved reading and retry.");return}
            }
            self.workoutProof=nil; self.publish();call.resolve(self.snapshot())
        }
    }
    @objc public func discardInvalidCheckpoint(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.restoreCheckpointIfNeeded()
            guard call.getBool("confirmed")==true,self.workoutProof==nil,self.checkpointFault else{call.reject("No unreadable pending capture confirmed for discard.");return}
            do{try self.clearCheckpoint();self.publish();call.resolve(self.snapshot())}
            catch{call.reject("Could not discard the unreadable pending capture.")}
        }
    }
    @objc public func clearCapture(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            self.restoreCheckpointIfNeeded()
            self.closeNow("profile-replaced")
            do{try self.clearCheckpoint()}catch{self.checkpointFault=true;call.reject("Private pending receipt could not clear.");return}
            UserDefaults.standard.removeObject(forKey:self.rememberedWorkoutDeviceKey);UserDefaults.standard.removeObject(forKey:self.rememberedMorningDeviceKey);self.workoutProof=nil;self.publish();call.resolve(self.snapshot())
        }
    }
    @objc public func connect(_ call:CAPPluginCall){
        DispatchQueue.main.async {
            self.restoreCheckpointIfNeeded()
            guard !self.checkpointFault,self.workoutProof==nil,UIApplication.shared.applicationState == .active, let central=self.manager, central.state == .poweredOn,
                  self.selected==nil,self.closing==nil, let raw=call.getString("deviceId"),let id=UUID(uuidString:raw),let device=self.found[id] else {call.reject("Choose a discovered heart-rate sensor first.");return}
            if call.getBool("rememberMorningDevice")==true {UserDefaults.standard.set(id.uuidString,forKey:self.rememberedMorningDeviceKey)}
            self.connectSelected(device,central:central);call.resolve(self.snapshot())
        }
    }
    private func connectSelected(_ device:CBPeripheral,central:CBCentralManager){
        wantsScan=false;central.stopScan(); if morningAutoTarget {autoTarget=nil;morningAutoTarget=false}; selected=device; generation=UUID().uuidString;sequence=0
        phase="connecting";publish()
        let gen=generation
        scheduleLimit(20){[weak self] in
            guard let self=self,self.generation==gen,self.phase=="connecting"||self.phase=="discovering-services" else{return}
            self.closeNow();self.phase="connection-timeout";self.publish()
        }
        central.connect(device,options:nil)
    }
    public func centralManagerDidUpdateState(_ central:CBCentralManager) {
        guard wantsScan||selected != nil||closing != nil else{return}
        if central.state == .poweredOn {
            guard wantsScan else{return}
            // A strap another app on this phone already holds has stopped advertising, so a scan never sees it. Ask iOS
            // for it as well. The athlete still chooses it by name, and letting go only drops this app's own link.
            for device in central.retrieveConnectedPeripherals(withServices:[service]) where found.count<50 {
                found[device.identifier]=device;names[device.identifier]=device.name ?? "Heart-rate sensor"
            }
            if let id=autoTarget,let device=found[id] ?? central.retrievePeripherals(withIdentifiers:[id]).first {
                connectSelected(device,central:central);return
            }
            phase="scanning";central.scanForPeripherals(withServices:[service],options:[CBCentralManagerScanOptionAllowDuplicatesKey:false]);publish()
            scheduleLimit(15){[weak self] in
                guard let self=self,self.wantsScan else{return}
                self.manager?.stopScan();self.wantsScan=false;self.autoTarget=nil;self.phase="scan-finished";self.publish()
            }
        }else if central.state != .unknown {
            closing=nil;closeNow("bluetooth-unavailable")
            switch central.state {
            case .unauthorized: phase="permission-denied"
            case .poweredOff: phase="bluetooth-off"
            case .resetting: phase="bluetooth-resetting"
            default: phase="unsupported"
            }
            publish()
        }
    }
    public func centralManager(_ central:CBCentralManager,didDiscover peripheral:CBPeripheral,advertisementData:[String:Any],rssi RSSI:NSNumber) {
        guard wantsScan,selected==nil,found.count<50 else{return}
        if let target=autoTarget,target==peripheral.identifier{connectSelected(peripheral,central:central);return}
        found[peripheral.identifier]=peripheral
        names[peripheral.identifier]=(advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? peripheral.name ?? "Heart-rate sensor"
        publish()
    }
    public func centralManager(_ central:CBCentralManager,didConnect peripheral:CBPeripheral) {
        enforceWorkoutDeadline()
        guard selected===peripheral,phase=="connecting"||phase=="reconnecting" else{central.cancelPeripheralConnection(peripheral);return}
        phase="discovering-services";publish();peripheral.delegate=self;peripheral.discoverServices([service])
        guard workoutActive else{return}
        // Back in range but not answering: drop the link so the same strap is asked for again.
        let gen=generation
        scheduleLimit(20){[weak self] in
            guard let self=self,self.generation==gen,self.phase=="discovering-services" else{return}
            self.failed(peripheral,"connection-timeout")
        }
    }
    // During a workout the athlete walks off to the sled, the rack or the water. Keep asking for the SAME strap until
    // it comes back, the athlete stops, Bluetooth goes off or the four-hour limit ends it. iOS holds the request with
    // the phone locked. Nothing is recorded while it is away: the time is a gap. Never another device, never a scan.
    private func keepAskingForStrap(_ peripheral:CBPeripheral,after seconds:Double = 0) {
        cancelLimit()
        if phase=="connected" {workoutProof?.interrupt();persistCheckpoint(force:true)}
        peripheral.delegate=nil
        generation=UUID().uuidString;sequence=0;phase="reconnecting";publish()
        guard seconds>0 else{manager?.connect(peripheral,options:nil);return}
        let gen=generation
        scheduleLimit(seconds){[weak self] in
            guard let self=self,self.workoutActive,self.generation==gen,self.phase=="reconnecting",self.selected===peripheral else{return}
            self.manager?.connect(peripheral,options:nil)
        }
    }
    private func failed(_ peripheral:CBPeripheral,_ reason:String){
        guard selected===peripheral else{return}
        if workoutActive,manager?.state == .poweredOn {
            if peripheral.state == .disconnected {keepAskingForStrap(peripheral,after:1);return}
            // Still linked but unusable. Dropping it brings didDisconnectPeripheral, which asks again.
            if phase=="connected" {workoutProof?.interrupt();persistCheckpoint(force:true)}
            cancelLimit();phase="reconnecting";publish();manager?.cancelPeripheralConnection(peripheral);return
        }
        closeNow(reason);phase=reason;publish()
    }
    private func finishClosing(_ peripheral:CBPeripheral)->Bool{
        guard closing===peripheral else{return false}
        closing=nil
        if phase=="disconnecting"{phase="idle"}
        publish();return true
    }
    public func centralManager(_ central:CBCentralManager,didFailToConnect peripheral:CBPeripheral,error:Error?) {if !finishClosing(peripheral){failed(peripheral,"connection-failed")}}
    public func centralManager(_ central:CBCentralManager,didDisconnectPeripheral peripheral:CBPeripheral,error:Error?) {
        if finishClosing(peripheral){return}
        enforceWorkoutDeadline()
        guard selected===peripheral else{return}
        guard workoutActive,central.state == .poweredOn else{failed(peripheral,"disconnected");return}
        keepAskingForStrap(peripheral)
    }
    public func peripheral(_ peripheral:CBPeripheral,didDiscoverServices error:Error?){
        guard selected===peripheral else{return}
        guard error==nil,let heart=peripheral.services?.first(where:{$0.uuid==service}) else{failed(peripheral,"heart-rate-service-unavailable");return}
        peripheral.discoverCharacteristics([measurement],for:heart)
    }
    public func peripheral(_ peripheral:CBPeripheral,didDiscoverCharacteristicsFor service:CBService,error:Error?){
        guard selected===peripheral,service.uuid==self.service else{return}
        guard error==nil,let item=service.characteristics?.first(where:{$0.uuid==measurement}),item.properties.contains(.notify) else{failed(peripheral,"heart-rate-measurement-unavailable");return}
        peripheral.setNotifyValue(true,for:item)
    }
    public func peripheral(_ peripheral:CBPeripheral,didUpdateNotificationStateFor characteristic:CBCharacteristic,error:Error?){
        guard selected===peripheral,characteristic.uuid==measurement else{return}
        guard error==nil,characteristic.isNotifying else{failed(peripheral,"notification-unavailable");return}
        cancelLimit();phase="connected";publish()
    }
    public func peripheral(_ peripheral:CBPeripheral,didUpdateValueFor characteristic:CBCharacteristic,error:Error?){
        enforceWorkoutDeadline()
        guard selected===peripheral,phase=="connected",characteristic.uuid==measurement,let gen=generation else{return}
        guard error==nil,let packet=characteristic.value else{failed(peripheral,"measurement-unavailable");return}
        sequence+=1
        // Workout proof is native so it does not depend on a live WebView
        // callback while the app is suspended. No raw packet crosses the bridge
        // in this mode. Native receipt timing is not sensor timing.
        if workoutActive {
            workoutProof?.accept(device:peripheral.identifier.uuidString,connection:gen,sequence:sequence,bytes:Array(packet),now:nowMs())
            if !workoutActive { closeNow("capture-limit"); return }
            persistCheckpoint()
            if UIApplication.shared.applicationState == .active {publish()}
            return
        }
        // Receipt time is not an RR sensor timestamp. No interpolation.
        notifyListeners("packet",data:["deviceId":peripheral.identifier.uuidString,"connectionId":gen,"sequence":sequence,
          "receivedAt":Date().timeIntervalSince1970*1000,"receiptMonotonicMs":nowMs(),
          "bytes":packet.map {Int($0)}])
    }
    deinit {if let observer=foregroundObserver{NotificationCenter.default.removeObserver(observer)};if let observer=foregroundReturnObserver{NotificationCenter.default.removeObserver(observer)};workoutDeadline?.cancel()}
}
