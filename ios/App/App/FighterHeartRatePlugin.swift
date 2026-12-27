import Foundation
import UIKit
import CoreBluetooth
import Capacitor

// Development-only foreground diagnostic. Bluetooth begins only on explicit
// scan; one selected peripheral; packets are transient, never stored or logged.
@objc(FighterHeartRatePlugin)
public final class FighterHeartRatePlugin: CAPPlugin, CAPBridgedPlugin, CBCentralManagerDelegate, CBPeripheralDelegate {
    public let identifier = "FighterHeartRatePlugin"
    public let jsName = "FighterHeartRate"
    public let pluginMethods:[CAPPluginMethod] = [
        CAPPluginMethod(name:"scan",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"connect",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"close",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"status",returnType:CAPPluginReturnPromise)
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
    private var sequence = 0
    private var limit:DispatchWorkItem?
    private var foregroundObserver:NSObjectProtocol?
    private func snapshot()->[String:Any] {
        ["phase":phase,"stateVersion":stateVersion,"closing":closing != nil,"devices":found.keys.map { id in ["id":id.uuidString,"name":names[id] ?? "Heart-rate sensor"] }.sorted { ($0["name"] ?? "") < ($1["name"] ?? "") },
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
    private func closeNow() {
        cancelLimit()
        wantsScan=false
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
            }
        }
        selected=nil; generation=nil; found.removeAll(); names.removeAll(); sequence=0; phase=closing==nil ? "idle":"disconnecting"
        publish()
    }
    @objc public func scan(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            guard UIApplication.shared.applicationState == .active else { call.reject("Open Fighter to look for a sensor."); return }
            guard self.selected==nil,self.closing==nil else { call.reject("Disconnect the current sensor first."); return }
            self.cancelLimit();self.found.removeAll();self.names.removeAll();self.wantsScan=true
            self.phase="checking-bluetooth";self.publish()
            if self.foregroundObserver==nil {
                self.foregroundObserver=NotificationCenter.default.addObserver(forName:UIApplication.didEnterBackgroundNotification,object:nil,queue:.main) { [weak self] _ in self?.closeNow() }
            }
            if self.manager==nil {self.manager=CBCentralManager(delegate:self,queue:.main)}
            else if let manager=self.manager {self.centralManagerDidUpdateState(manager)}
            call.resolve(self.snapshot())
        }
    }
    @objc public func status(_ call:CAPPluginCall) { DispatchQueue.main.async {call.resolve(self.snapshot())} }
    @objc public func close(_ call:CAPPluginCall) {DispatchQueue.main.async {self.closeNow();call.resolve(self.snapshot())}}
    @objc public func connect(_ call:CAPPluginCall){
        DispatchQueue.main.async {
            guard UIApplication.shared.applicationState == .active, let central=self.manager, central.state == .poweredOn,
                  self.selected==nil,self.closing==nil, let raw=call.getString("deviceId"),let id=UUID(uuidString:raw),let device=self.found[id] else {call.reject("Choose a discovered heart-rate sensor first.");return}
            self.wantsScan=false;central.stopScan(); self.selected=device; self.generation=UUID().uuidString;self.sequence=0
            self.phase="connecting";self.publish()
            let gen=self.generation
            self.scheduleLimit(20){[weak self] in
                guard let self=self,self.generation==gen,self.phase=="connecting"||self.phase=="discovering-services" else{return}
                self.closeNow();self.phase="connection-timeout";self.publish()
            }
            central.connect(device,options:nil);call.resolve(self.snapshot())
        }
    }
    public func centralManagerDidUpdateState(_ central:CBCentralManager) {
        guard wantsScan||selected != nil||closing != nil else{return}
        if central.state == .poweredOn {
            guard wantsScan else{return}
            phase="scanning";central.scanForPeripherals(withServices:[service],options:[CBCentralManagerScanOptionAllowDuplicatesKey:false]);publish()
            scheduleLimit(15){[weak self] in
                guard let self=self,self.wantsScan else{return}
                self.manager?.stopScan();self.wantsScan=false;self.phase="scan-finished";self.publish()
            }
        }else if central.state != .unknown {
            closing=nil;closeNow()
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
        found[peripheral.identifier]=peripheral
        names[peripheral.identifier]=(advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? peripheral.name ?? "Heart-rate sensor"
        publish()
    }
    public func centralManager(_ central:CBCentralManager,didConnect peripheral:CBPeripheral) {
        guard selected===peripheral else{central.cancelPeripheralConnection(peripheral);return}
        phase="discovering-services";publish();peripheral.delegate=self;peripheral.discoverServices([service])
    }
    private func failed(_ peripheral:CBPeripheral,_ reason:String){
        guard selected===peripheral else{return}
        closeNow();phase=reason;publish()
    }
    private func finishClosing(_ peripheral:CBPeripheral)->Bool{
        guard closing===peripheral else{return false}
        closing=nil
        if phase=="disconnecting"{phase="idle"}
        publish();return true
    }
    public func centralManager(_ central:CBCentralManager,didFailToConnect peripheral:CBPeripheral,error:Error?) {if !finishClosing(peripheral){failed(peripheral,"connection-failed")}}
    public func centralManager(_ central:CBCentralManager,didDisconnectPeripheral peripheral:CBPeripheral,error:Error?) {if !finishClosing(peripheral){failed(peripheral,"disconnected")}}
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
        guard selected===peripheral,phase=="connected",characteristic.uuid==measurement,let gen=generation else{return}
        guard error==nil,let packet=characteristic.value else{failed(peripheral,"measurement-unavailable");return}
        sequence+=1
        // Receipt time is not an RR sensor timestamp. No interpolation.
        notifyListeners("packet",data:["deviceId":peripheral.identifier.uuidString,"connectionId":gen,"sequence":sequence,
          "receivedAt":Date().timeIntervalSince1970*1000,"receiptMonotonicMs":ProcessInfo.processInfo.systemUptime*1000,
          "bytes":packet.map {Int($0)}])
    }
    deinit {if let observer=foregroundObserver{NotificationCenter.default.removeObserver(observer)}}
}
