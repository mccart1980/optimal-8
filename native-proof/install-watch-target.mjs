// Adds only Watch target, shared Swift membership, and bridge activation.
import fs from 'node:fs';
const p='ios/App/App.xcodeproj/project.pbxproj';
let s=fs.readFileSync(p,'utf8');
const id=n=>'D95'+String(n).padStart(21,'0');
const replace=(a,b)=>{if(s.split(a).length!==2)throw Error('Watch installer anchor changed: '+a);s=s.replace(a,b)};
const add=(section,body)=>replace('/* End '+section+' section */',body+'\n/* End '+section+' section */');
const refs=[
 ['App/FighterWatchBridgePlugin.swift','sourcecode.swift'],
 ['Shared/FighterWatchPacket.swift','sourcecode.swift'],
 ['Shared/FighterWristTrial.swift','sourcecode.swift'],
 ['FighterWatch/FighterWatchApp.swift','sourcecode.swift'],
 ['FighterWatch/WatchWorkoutDiagnostic.swift','sourcecode.swift'],
 ['FighterWatch/WatchHeartRatePacket.swift','sourcecode.swift'],
 ['FighterWatch/WristMotionReceiptLedger.swift','sourcecode.swift'],
 ['FighterWatch/Info.plist','text.plist.xml'],
 ['FighterWatch/FighterWatch.entitlements','text.plist.entitlements'],
 ['FighterWatch/Assets.xcassets','folder.assetcatalog'],
 ['FighterWatch/PrivacyInfo.xcprivacy','text.xml']
];
if(!s.includes(id(40))){
 const refLines=refs.map(([path,type],i)=>`        ${id(i+1)} /* ${path.split('/').at(-1)} */ = {isa = PBXFileReference; lastKnownFileType = ${type}; path = "${path}"; sourceTree = SOURCE_ROOT; };`).join('\n');
 add('PBXFileReference',refLines+'\n'+`        ${id(12)} /* FighterWatch.app */ = {isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = FighterWatch.app; sourceTree = BUILT_PRODUCTS_DIR; };`);
 const appSources=[1,2,3].map((n,i)=>[id(13+i),id(n)]),watchSources=[2,3,4,5,6,7].map((n,i)=>[id(16+i),id(n)]),resources=[[id(22),id(10)],[id(23),id(11)]];
 add('PBXBuildFile',[...appSources,...watchSources,...resources,[id(24),id(12)]].map(([bid,rid])=>`        ${bid} = {isa = PBXBuildFile; fileRef = ${rid}; };`).join('\n'));
 add('PBXFrameworksBuildPhase',`        ${id(41)} = {isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; };`);
 add('PBXSourcesBuildPhase',`        ${id(42)} = {isa = PBXSourcesBuildPhase; buildActionMask = 2147483647; files = (${watchSources.map(a=>a[0]).join(', ')}, ); runOnlyForDeploymentPostprocessing = 0; };`);
 add('PBXResourcesBuildPhase',`        ${id(43)} = {isa = PBXResourcesBuildPhase; buildActionMask = 2147483647; files = (${resources.map(a=>a[0]).join(', ')}, ); runOnlyForDeploymentPostprocessing = 0; };`);
 add('PBXCopyFilesBuildPhase',`        ${id(44)} /* Embed Watch Content */ = {isa = PBXCopyFilesBuildPhase; buildActionMask = 2147483647; dstPath = "$(CONTENTS_FOLDER_PATH)/Watch"; dstSubfolderSpec = 16; files = (${id(24)}, ); name = "Embed Watch Content"; runOnlyForDeploymentPostprocessing = 0; };`);
 add('PBXContainerItemProxy',`        ${id(45)} = {isa = PBXContainerItemProxy; containerPortal = 504EC2FC1FED79650016851F; proxyType = 1; remoteGlobalIDString = ${id(40)}; remoteInfo = FighterWatch; };`);
 add('PBXTargetDependency',`        ${id(46)} = {isa = PBXTargetDependency; target = ${id(40)}; targetProxy = ${id(45)}; };`);
 add('PBXNativeTarget',`        ${id(40)} /* FighterWatch */ = {isa = PBXNativeTarget; buildConfigurationList = ${id(47)}; buildPhases = (${id(42)}, ${id(41)}, ${id(43)}, ); buildRules = (); dependencies = (); name = FighterWatch; productName = FighterWatch; productReference = ${id(12)}; productType = "com.apple.product-type.application"; };`);
 const options='ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon; CODE_SIGN_ENTITLEMENTS = FighterWatch/FighterWatch.entitlements; CODE_SIGN_STYLE = Automatic; CURRENT_PROJECT_VERSION = 4; MARKETING_VERSION = 1.0; GENERATE_INFOPLIST_FILE = NO; INFOPLIST_FILE = FighterWatch/Info.plist; LD_RUNPATH_SEARCH_PATHS = ("$(inherited)", "@executable_path/Frameworks", ); PRODUCT_BUNDLE_IDENTIFIER = "$(FIGHTER_WATCH_BUNDLE_ID)"; PRODUCT_NAME = "$(TARGET_NAME)"; SDKROOT = watchos; SKIP_INSTALL = YES; SUPPORTED_PLATFORMS = "watchos watchsimulator"; SWIFT_VERSION = 5.0; TARGETED_DEVICE_FAMILY = 4; WATCHOS_DEPLOYMENT_TARGET = 10.0;';
 add('XCBuildConfiguration',`        ${id(48)} = {isa = XCBuildConfiguration; buildSettings = {${options}}; name = Debug; };\n        ${id(49)} = {isa = XCBuildConfiguration; buildSettings = {${options}}; name = Release; };`);
 add('XCConfigurationList',`        ${id(47)} = {isa = XCConfigurationList; buildConfigurations = (${id(48)}, ${id(49)}, ); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; };`);
 // Group references: source-root paths avoid nesting mistakes or moving other files.
 replace('                F10000000000000000000012 /* TimerWidget.appex */,','                F10000000000000000000012 /* TimerWidget.appex */,\n                '+id(12)+' /* FighterWatch.app */,');
 replace('                F30000000000000000000001 /* TimerWidget */,','                F30000000000000000000001 /* TimerWidget */,\n                '+refs.map((_,i)=>id(i+1)+',').join(' '));
 replace('                F30000000000000000000002 /* TimerWidget */,','                F30000000000000000000002 /* TimerWidget */,\n                '+id(40)+' /* FighterWatch */,');
 replace('                F30000000000000000000006 /* Embed App Extensions */,','                F30000000000000000000006 /* Embed App Extensions */,\n                '+id(44)+',');
 replace('                F30000000000000000000008,','                F30000000000000000000008,\n                '+id(46)+',');
 const anchor='\t\t\t\t504EC3081FED79650016851F /* AppDelegate.swift in Sources */,';
 replace(anchor,anchor+'\n                '+appSources.map(a=>a[0]+',').join(' '));
 fs.writeFileSync(p,s)
}
const app='ios/App/App/AppDelegate.swift',store='ios/App/App/FighterStorePlugin.swift';
let a=fs.readFileSync(app,'utf8'),b=fs.readFileSync(store,'utf8');
if(!a.includes('FighterWatchPhone.shared')){const marker='// Override point for customization after application launch.';if(!a.includes(marker))throw Error('AppDelegate anchor missing');a=a.replace(marker,marker+'\n        _ = FighterWatchPhone.shared');fs.writeFileSync(app,a)}
if(!b.includes('FighterWatchBridgePlugin()')){const marker='bridge?.registerPluginInstance(FighterHealthPlugin())';if(!b.includes(marker))throw Error('Bridge anchor missing');b=b.replace(marker,marker+'\n        bridge?.registerPluginInstance(FighterWatchBridgePlugin())');fs.writeFileSync(store,b)}
console.log('Watch target and bridge installed; no signing performed.');
