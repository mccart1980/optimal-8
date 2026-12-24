import Foundation
import HealthKit
import Capacitor

// Read-only, on explicit request. Samples are shown to the athlete and never
// written into FighterRecordStore, workouts, account snapshots or network logs.
@objc(FighterHealthPlugin)
public class FighterHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FighterHealthPlugin"
    public let jsName = "FighterHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name:"requestRead",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"latest",returnType:CAPPluginReturnPromise)
    ]
    private lazy var store = HKHealthStore()
    private let measurements:[(String,HKQuantityTypeIdentifier,HKUnit)] = [
        ("restingHeartRate",.restingHeartRate,HKUnit.count().unitDivided(by:.minute())),
        ("hrv",.heartRateVariabilitySDNN,HKUnit.secondUnit(with:.milli)),
        ("bodyMass",.bodyMass,HKUnit.gramUnit(with:.kilo))
    ]
    @objc func requestRead(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {call.resolve(["available":false]);return}
        let kinds=Set<HKObjectType>(measurements.compactMap {HKObjectType.quantityType(forIdentifier:$0.1)})
        store.requestAuthorization(toShare:[],read:kinds) { success,error in
            if error != nil {call.reject("Apple Health is unavailable or the request could not complete.");return}
            // Success means the system processed the request, not that read
            // access to any individual sample was granted.
            call.resolve(["available":true,"requestCompleted":success])
        }
    }
    private func readOne(_ id:HKQuantityTypeIdentifier,_ unit:HKUnit,completion:@escaping([String:Any]?)->Void){
        guard let type=HKObjectType.quantityType(forIdentifier:id) else {completion(nil);return}
        let q=HKSampleQuery(sampleType:type,predicate:nil,limit:1,sortDescriptors:[NSSortDescriptor(key:HKSampleSortIdentifierEndDate,ascending:false)]){_,samples,error in
            guard error==nil,let s=samples?.first as? HKQuantitySample else {completion(nil);return}
            let value=s.quantity.doubleValue(for:unit)
            guard value.isFinite else {completion(nil);return}
            completion(["value":value,"measuredAt":s.endDate.timeIntervalSince1970*1000])
        }
        store.execute(q)
    }
    @objc func latest(_ call:CAPPluginCall){
        guard HKHealthStore.isHealthDataAvailable() else {call.resolve(["available":false]);return}
        // Query sequentially to avoid a shared-result data race. Missing and
        // denied samples are indistinguishable, as required by HealthKit.
        func read(_ i:Int,_ result:[String:Any]){
            if i>=measurements.count{call.resolve(["available":true,"readings":result]);return}
            let item=measurements[i]
            readOne(item.1,item.2){value in
                var next=result
                if let v=value {next[item.0]=v}
                read(i+1,next)
            }
        }
        read(0,[:])
    }
}
