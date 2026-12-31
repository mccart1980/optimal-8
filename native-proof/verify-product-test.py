"""Rehearse packaging and release guards without Apple services or signatures."""
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
from tempfile import TemporaryDirectory
import plistlib, json
import unittest

spec=spec_from_file_location("verify", Path(__file__).with_name("verify-product.py"))
v=module_from_spec(spec); spec.loader.exec_module(v)

def make_fixture(root, variant, version):
    base,label=v.sync_identity.PROFILES[variant]
    widget_label="Fighter BETA Timer" if variant=="beta" else "Fighter Timer"
    watch_label="Fighter BETA Watch" if variant=="beta" else "Fighter Watch"
    app=root/"App.app"
    widget=app/"PlugIns/TimerWidget.appex"
    watch=app/"Watch/FighterWatch.app"
    for b in (app,widget,watch): b.mkdir(parents=True)
    def write(b,identity,display,extra={}):
        d={"CFBundleIdentifier":identity,"CFBundleDisplayName":display,"CFBundleVersion":version,
           "CFBundleShortVersionString":"1.0","FighterProductVariant":variant,**extra}
        (b/"Info.plist").write_bytes(plistlib.dumps(d))
    write(app,base,label)
    write(widget,base+".TimerWidget",widget_label)
    write(watch,base+".watchkitapp",watch_label,{"WKCompanionAppBundleIdentifier":base,"WKBackgroundModes":["workout-processing"],"UIBackgroundModes":["audio"]})
    (app/"public").mkdir()
    (app/"public/index.html").touch()
    (app/"PrivacyInfo.xcprivacy").touch()
    (app/"capacitor.config.json").write_text(json.dumps({"appId":base,"appName":label,"webDir":"dist-native"}))
    (app/"public/fighter-product.json").write_text(json.dumps({"variant":variant,"bundleId":base,"commit":"test"}))
    return app

class TestProducts(unittest.TestCase):
    def test_profiles(self):
        for variant in ("personal","beta"):
            with self.subTest(variant=variant), TemporaryDirectory() as t:
                app=make_fixture(Path(t),variant,"5")
                v.verify(app,variant,"5",commit="test",require_watch=True)
                with self.assertRaises(ValueError): v.verify(app,"beta" if variant=="personal" else "personal","5")
                with self.assertRaises(ValueError): v.verify(app,variant,"4")
                with self.assertRaises(ValueError): v.verify(app,variant,"5",commit="wrong")
    def test_watch_pairing(self):
        with TemporaryDirectory() as t:
            app=make_fixture(Path(t),"beta","1")
            info=app/"Watch/FighterWatch.app/Info.plist"
            data=plistlib.loads(info.read_bytes())
            data["WKCompanionAppBundleIdentifier"]="com.optimalfighter.training"
            info.write_bytes(plistlib.dumps(data))
            with self.assertRaises(ValueError): v.verify(app,"beta","1",require_watch=True)
    def test_watch_background_modes(self):
        for variant in ("personal","beta"):
            for key,bad in [("WKBackgroundModes",["workout-processing","audio"]), ("UIBackgroundModes",[])]:
                with self.subTest(variant=variant,key=key), TemporaryDirectory() as t:
                    app=make_fixture(Path(t),variant,"5")
                    info=app/"Watch/FighterWatch.app/Info.plist"
                    data=plistlib.loads(info.read_bytes())
                    data[key]=bad
                    info.write_bytes(plistlib.dumps(data))
                    with self.assertRaisesRegex(ValueError,"Watch.*mode"): v.verify(app,variant,"5",require_watch=True)
    def test_disallow_stale_web(self):
        with TemporaryDirectory() as t:
            app=make_fixture(Path(t),"personal","5")
            marker=app/"public/fighter-product.json"
            marker.write_text(json.dumps({"variant":"beta","bundleId":"com.optimalfighter.training.beta"}))
            with self.assertRaises(ValueError): v.verify(app,"personal","5")
    def test_beta_requires_marker(self):
        with TemporaryDirectory() as t:
            app=make_fixture(Path(t),"beta","1")
            (app/"public/fighter-product.json").unlink()
            with self.assertRaises(ValueError): v.sync_identity.verify(app/"capacitor.config.json","beta","com.optimalfighter.training.beta","Fighter BETA")
    def test_signed_guard_only_accepts_isolated_group(self):
        target="com.optimalfighter.training.beta"
        e={"application-identifier":"TEAM."+target,"com.apple.developer.team-identifier":"TEAM",
           "keychain-access-groups":["TEAM."+target],"com.apple.developer.healthkit":True}
        self.assertEqual(v.check_entitlements(e,target,health=True),"TEAM."+target)
        # A real distribution profile lists the team wildcard. Accept it there, and never in the app's own signature.
        real={**e,"keychain-access-groups":["TEAM.*","com.apple.token"]}
        self.assertEqual(v.check_entitlements(real,target,health=True,profile=True),"TEAM."+target)
        with self.assertRaises(ValueError): v.check_entitlements(real,target,health=True)
        with self.assertRaises(ValueError): v.check_entitlements({**e,"keychain-access-groups":["OTHER.*"]},target,health=True,profile=True)
        for key,value in [("application-identifier","TEAM.com.optimalfighter.training"),
                          ("keychain-access-groups",["TEAM."+target,"TEAM.com.optimalfighter.training"]),
                          ("com.apple.security.application-groups",["group.shared"]),
                          ("com.apple.developer.ubiquity-kvstore-identifier","TEAM.shared"),
                          ("get-task-allow",True),("com.apple.developer.healthkit",False)]:
            with self.subTest(key=key),self.assertRaises(ValueError): v.check_entitlements({**e,key:value},target,health=True)

if __name__=="__main__": unittest.main()
