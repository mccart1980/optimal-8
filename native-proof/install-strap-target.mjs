// Developer-only native project registration, preserving the beta identity
// build phase and any Watch target. Refuse ambiguous anchors.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const pbx='ios/App/App.xcodeproj/project.pbxproj',bridge='ios/App/App/FighterStorePlugin.swift',plist='ios/App/App/Info.plist',privacy='ios/App/App/PrivacyInfo.xcprivacy';
let p=readFileSync(pbx,'utf8');
function once(s,old,next){if(s.includes(next))return s;if(s.split(old).length!==2)throw Error('Ambiguous native project anchor '+old);return s.replace(old,next);}
for(const [i,name] of [[31,'FighterHeartRatePlugin.swift'],[32,'FighterWorkoutHeartRateProof.swift']]){
 if(!existsSync('ios/App/App/'+name))throw Error('Missing '+name);
 const f='F100000000000000000000'+i,b='F200000000000000000000'+i;
 if(p.includes(f)&&p.includes(b))continue;
 if(p.includes(f)||p.includes(b))throw Error('Native project identifier conflict');
 p=once(p,'/* Begin PBXBuildFile section */','/* Begin PBXBuildFile section */\n\t\t'+b+' /* '+name+' in Sources */ = {isa = PBXBuildFile; fileRef = '+f+' /* '+name+' */; };');
 p=once(p,'/* Begin PBXFileReference section */','/* Begin PBXFileReference section */\n\t\t'+f+' /* '+name+' */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = '+name+'; sourceTree = "<group>"; };');
 const group='\t\t\t\tF10000000000000000000006 /* FighterHealthPlugin.swift */,';
 const sources='\t\t\t\tF20000000000000000000006 /* FighterHealthPlugin.swift in Sources */,';
 p=once(p,group,group+'\n\t\t\t\t'+f+' /* '+name+' */,');
 p=once(p,sources,sources+'\n\t\t\t\t'+b+' /* '+name+' in Sources */,');
}
writeFileSync(pbx,p);
let b=readFileSync(bridge,'utf8');b=once(b,'bridge?.registerPluginInstance(FighterHealthPlugin())','bridge?.registerPluginInstance(FighterHealthPlugin())\n        bridge?.registerPluginInstance(FighterHeartRatePlugin())');writeFileSync(bridge,b);
let info=readFileSync(plist,'utf8');if(!info.includes('NSBluetoothAlwaysUsageDescription'))info=once(info,'\t<key>NSHealthShareUsageDescription</key>','\t<key>NSBluetoothAlwaysUsageDescription</key>\n\t<string>Connect your chosen chest strap and record workout heart rate while the app is in the background, when iOS permits. Readings stay private on your device.</string>\n\t<key>NSHealthShareUsageDescription</key>');
if(!info.includes('UIBackgroundModes'))info=once(info,'\t<key>NSHealthShareUsageDescription</key>','\t<key>UIBackgroundModes</key>\n\t<array><string>bluetooth-central</string></array>\n\t<key>NSHealthShareUsageDescription</key>');
else if(!info.includes('bluetooth-central'))throw Error('Add Bluetooth background mode to existing modes explicitly');
writeFileSync(plist,info);
let manifest=readFileSync(privacy,'utf8');if(!manifest.includes('35F9.1'))manifest=once(manifest,'<key>NSPrivacyAccessedAPITypes</key><array/>','<key>NSPrivacyAccessedAPITypes</key><array>\n        <dict><key>NSPrivacyAccessedAPIType</key><string>NSPrivacyAccessedAPICategorySystemBootTime</string><key>NSPrivacyAccessedAPITypeReasons</key><array><string>35F9.1</string></array></dict>\n    </array>');
writeFileSync(privacy,manifest);console.log('Native chest strap registration ready.');
