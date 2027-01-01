"""Proof-only temporary worktree edits: observe real simulator OS pending requests."""
from pathlib import Path
import shutil,sys
root=Path(sys.argv[1]).resolve()
assert (root/".git").exists()
html=root/"index.html"
s=html.read_text();anchor='<script type="module" src="/src/main.jsx"></script>';assert s.count(anchor)==1
html.write_text(s.replace(anchor,'<script src="/native-reminder-proof-driver.js"></script>\n    '+anchor))
shutil.copyfile(sys.argv[2],root/"public/native-reminder-proof-driver.js")
swift=root/"ios/App/App/FighterStorePlugin.swift"
s=swift.read_text().replace("import Capacitor","import Capacitor\n#if targetEnvironment(simulator)\nimport WebKit\nimport UIKit\nimport UserNotifications\n#endif",1)
anchor="bridge?.registerPluginInstance(FighterDistancePlugin())";assert s.count(anchor)==1
s=s.replace(anchor,anchor+"\n        #if targetEnvironment(simulator)\n        reminderProofTick(attempt: 0)\n        #endif")
s+="""
#if targetEnvironment(simulator)
private extension FighterBridgeController {
    func reminderProofWebView(_ v:UIView)->WKWebView? {
        if let web=v as? WKWebView{return web}
        for c in v.subviews {if let web=reminderProofWebView(c){return web}}
        return nil
    }
    func reminderProofTick(attempt:Int){
        guard attempt<240 else{return}
        DispatchQueue.main.asyncAfter(deadline:.now()+1){[weak self] in
            guard let self else{return}
            guard let web=self.reminderProofWebView(self.view) else {self.reminderProofTick(attempt:attempt+1);return}
            // Actual OS notifications, not an emulated bridge. Expose only these
            // test app identifiers and generic notification text.
            UNUserNotificationCenter.current().getPendingNotificationRequests { req in
                let rows:[[String:Any]]=req.filter{$0.identifier.hasPrefix("fighter.")}.map { r in
                    var row:[String:Any]=["id":r.identifier,"body":r.content.body,"repeats":r.trigger?.repeats ?? false]
                    if let t=r.trigger as? UNCalendarNotificationTrigger {
                        row["weekday"]=t.dateComponents.weekday;row["hour"]=t.dateComponents.hour;row["minute"]=t.dateComponents.minute
                    }
                    return row
                }
                if let bytes=try? JSONSerialization.data(withJSONObject:rows),let json=String(data:bytes,encoding:.utf8){
                    DispatchQueue.main.async {web.evaluateJavaScript("window.__FIGHTER_REMINDER_PENDING__="+json,completionHandler:nil)}
                }
            }
            func save(_ name:String,_ answer:Any?){
                guard let json=answer as? String,let data=json.data(using:.utf8),
                      let docs=try? FileManager.default.url(for:.documentDirectory,in:.userDomainMask,appropriateFor:nil,create:true) else{return}
                try? data.write(to:docs.appendingPathComponent(name),options:.atomic)
            }
            web.evaluateJavaScript("window.__FIGHTER_REMINDER_PROGRESS__ || null"){ v,_ in save("reminder-proof-progress.json",v) }
            web.evaluateJavaScript("window.__FIGHTER_REMINDER_RESULT__ || null"){ v,_ in
                if let json=v as? String{save("reminder-proof.json",json)}
                else{self.reminderProofTick(attempt:attempt+1)}
            }
        }
    }
}
#endif
"""
swift.write_text(s)
