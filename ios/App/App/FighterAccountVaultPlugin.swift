import Foundation
import Security
import Capacitor

// Device-only encrypted keychain entry. No password is retained by the app.
@objc(FighterAccountVaultPlugin)
public class FighterAccountVaultPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FighterAccountVaultPlugin"
    public let jsName = "FighterAccountVault"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]
    private let queue = DispatchQueue(label:"com.optimalfighter.training.account-vault")
    private var query: [String:Any] {
        [kSecClass as String:kSecClassGenericPassword,
         kSecAttrService as String:"com.optimalfighter.training.account",
         kSecAttrAccount as String:"backup-session",
         kSecAttrSynchronizable as String:false]
    }
    @objc func read(_ call: CAPPluginCall) {
        queue.async {
            var q=self.query
            q[kSecReturnData as String]=true
            q[kSecMatchLimit as String]=kSecMatchLimitOne
            var result:CFTypeRef?
            let status=SecItemCopyMatching(q as CFDictionary,&result)
            if status==errSecItemNotFound {call.resolve(["session":NSNull()]);return}
            guard status==errSecSuccess,let data=result as? Data,let session=String(data:data,encoding:.utf8) else {call.reject("Account keychain unavailable.");return}
            call.resolve(["session":session])
        }
    }
    @objc func write(_ call: CAPPluginCall) {
        guard let session=call.getString("session"),let data=session.data(using:.utf8),data.count<=16_384 else {call.reject("Invalid session.");return}
        queue.async {
            let q=self.query,values:[String:Any]=[kSecValueData as String:data]
            var result=SecItemUpdate(q as CFDictionary,values as CFDictionary)
            if result==errSecItemNotFound {
                var add=q;add[kSecValueData as String]=data;add[kSecAttrAccessible as String]=kSecAttrAccessibleWhenUnlockedThisDeviceOnly
                result=SecItemAdd(add as CFDictionary,nil)
            }
            if result==errSecSuccess{call.resolve()}else{call.reject("Could not save account session.")}
        }
    }
    @objc func clear(_ call: CAPPluginCall) {
        queue.async {
            let result=SecItemDelete(self.query as CFDictionary)
            if result==errSecSuccess||result==errSecItemNotFound{call.resolve()}else{call.reject("Could not remove account session.")}
        }
    }
}
