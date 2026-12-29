import Foundation
import StoreKit
import Capacitor

// StoreKit restore/entitlement foundation. No purchase path or live product
// is activated until an approved commercial model supplies product IDs.
@objc(FighterCommercePlugin)
public class FighterCommercePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FighterCommercePlugin"
    public let jsName = "FighterCommerce"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name:"products",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"entitlements",returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"restore",returnType:CAPPluginReturnPromise)
    ]
    private func ids(_ call:CAPPluginCall)->[String]? {
        // The development beta never contacts StoreKit products or restores
        // purchases, even if called directly by a diagnostic web view.
        guard Bundle.main.bundleIdentifier == "com.optimalfighter.training",
              let list=call.getArray("ids",String.self),!list.isEmpty,list.count<=10,
              list.allSatisfy({$0.hasPrefix("com.optimalfighter.training.")&&$0.count<=100}) else{return nil}
        return Array(Set(list))
    }
    private func verifiedIDs(_ allowed:Set<String>) async -> [String] {
        var result=Set<String>()
        for await verification in Transaction.currentEntitlements {
            guard case .verified(let tx)=verification,
                  allowed.contains(tx.productID), tx.revocationDate==nil,
                  !tx.isUpgraded else {continue}
            result.insert(tx.productID)
        }
        return result.sorted()
    }
    @objc func products(_ call:CAPPluginCall) {
        guard let allowed=ids(call) else{call.reject("No approved products configured.");return}
        Task {
            do {
                let items=try await Product.products(for:allowed).filter{$0.type == .nonConsumable || $0.type == .autoRenewable}
                let answer=items.map{["id":$0.id,"name":$0.displayName,"description":$0.description,"price":$0.displayPrice,"subscription":$0.type == .autoRenewable] as [String:Any]}
                call.resolve(["products":answer])
            }catch{call.reject("App Store product details are unavailable.")}
        }
    }
    @objc func entitlements(_ call:CAPPluginCall) {
        guard let allowed=ids(call) else{call.reject("No approved products configured.");return}
        Task{call.resolve(["ids":await self.verifiedIDs(Set(allowed))])}
    }
    @objc func restore(_ call:CAPPluginCall) {
        guard let allowed=ids(call) else{call.reject("No approved products configured.");return}
        // AppStore.sync may show an Apple Account prompt. Called only from
        // the athlete's explicit Restore Purchases button.
        Task { @MainActor in
            do{try await AppStore.sync();call.resolve(["ids":await self.verifiedIDs(Set(allowed))])}
            catch{call.reject("Purchase restoration could not be confirmed.")}
        }
    }
}
