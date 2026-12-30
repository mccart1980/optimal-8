import Foundation
import Capacitor

@objc(FighterStorePlugin)
public class FighterStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FighterStorePlugin"
    public let jsName = "FighterStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "readAll", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise)
    ]
    private let queue = DispatchQueue(label: "com.optimalfighter.training.records")
    private func store() throws -> FighterRecordStore {
        let base = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        var folder = base.appendingPathComponent("FighterRecords", isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        // Health-related data must not silently go into iCloud device backup.
        var flags = URLResourceValues()
        flags.isExcludedFromBackup = true
        try folder.setResourceValues(flags)
        return FighterRecordStore(url: folder.appendingPathComponent("records-v1.json"))
    }
    @objc func readAll(_ call: CAPPluginCall) {
        queue.async {
            do { call.resolve(["values": try self.store().readAll()]) }
            catch { call.reject("Fighter records could not be read.") }
        }
    }
    @objc func write(_ call: CAPPluginCall) {
        let object = call.getObject("values") ?? [:]
        let rawRemove = call.getArray("remove") ?? []
        guard let values = object as? [String: String], let remove = rawRemove as? [String] else {
            call.reject("Invalid record transaction."); return
        }
        queue.async {
            do { try self.store().write(values: values, remove: remove); call.resolve() }
            catch { call.reject("Fighter records could not be saved.") }
        }
    }
}

final class FighterBridgeController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(FighterStorePlugin())
        bridge?.registerPluginInstance(FighterTimekeeperPlugin())
        bridge?.registerPluginInstance(FighterAccountVaultPlugin())
        bridge?.registerPluginInstance(FighterHealthPlugin())
        bridge?.registerPluginInstance(FighterWatchBridgePlugin())
        bridge?.registerPluginInstance(FighterHeartRatePlugin())
        bridge?.registerPluginInstance(FighterLiveActivityPlugin())
        bridge?.registerPluginInstance(FighterCommercePlugin())
        bridge?.registerPluginInstance(FighterDistancePlugin())
    }
}
