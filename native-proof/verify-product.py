"""Fail-closed check for packaged local app/widget and optional Watch identity."""
import argparse
import json
from pathlib import Path
import plistlib
import subprocess

from importlib.util import module_from_spec, spec_from_file_location
spec = spec_from_file_location("sync_identity", Path(__file__).with_name("verify-sync.py"))
sync_identity = module_from_spec(spec)
spec.loader.exec_module(sync_identity)

def require(condition, explanation):
    if not condition:
        raise ValueError(explanation)

def info(bundle, identity, label, version, variant):
    d = plistlib.loads((bundle / "Info.plist").read_bytes())
    require(d.get("CFBundleIdentifier") == identity, f"Wrong bundle identifier in {bundle.name}")
    require(d.get("CFBundleDisplayName") == label, f"Wrong display name in {bundle.name}")
    require(d.get("CFBundleVersion") == version, f"Wrong build number in {bundle.name}")
    require(d.get("CFBundleShortVersionString") == "1.0", f"Unexpected version in {bundle.name}")
    if variant is not None:
        require(d.get("FighterProductVariant") == variant, f"Wrong product variant in {bundle.name}")
    return d

def check_entitlements(e, identity, *, health=False, profile=False):
    app_id = e.get("application-identifier") or e.get("com.apple.application-identifier")
    team = e.get("com.apple.developer.team-identifier")
    require(team and app_id == team + "." + identity, "Signing identity does not match product")
    # Apple's distribution profiles always list the team wildcard and com.apple.token. That is what Apple would allow,
    # not what the app uses: the app's own signature must still name nothing but itself.
    allowed = {app_id} | ({team + ".*", "com.apple.token"} if profile else set())
    require(set(e.get("keychain-access-groups", [app_id])) <= allowed, "Shared keychain access group is forbidden")
    for key in ("com.apple.security.application-groups",
                "com.apple.developer.icloud-container-identifiers",
                "com.apple.developer.ubiquity-container-identifiers",
                "com.apple.developer.ubiquity-kvstore-identifier"):
        require(not e.get(key), f"Shared data entitlement forbidden: {key}")
    require(not e.get("get-task-allow"), "Development/debug signing is not a TestFlight distribution signature")
    if health:
        require(e.get("com.apple.developer.healthkit") is True, "HealthKit entitlement missing")
    return app_id

def check_signature(bundle, identity, *, health=False):
    # Read, never create or alter signatures. A signed archive is checked
    # only in a later protected, separately owner-approved release workflow.
    subprocess.run(["/usr/bin/codesign", "--verify", "--strict", str(bundle)], check=True)
    raw = subprocess.check_output(
        ["/usr/bin/codesign", "-d", "--entitlements", ":-", str(bundle)],
        stderr=subprocess.DEVNULL)
    app_id = check_entitlements(plistlib.loads(raw), identity, health=health)
    profile = bundle / "embedded.mobileprovision"
    require(profile.is_file(), "Distribution provisioning profile missing")
    raw_profile = subprocess.check_output(["/usr/bin/security", "cms", "-D", "-i", str(profile)],
                                           stderr=subprocess.DEVNULL)
    pe = plistlib.loads(raw_profile)["Entitlements"]
    require(pe.get("application-identifier") == app_id, "Provisioning profile belongs to another product")
    check_entitlements(pe, identity, health=health, profile=True)

def verify(app: Path, variant: str, version: str, *, commit: str = None, require_watch=False, signed=False):
    base, label = sync_identity.PROFILES[variant]
    widget_id = base + ".TimerWidget"
    watch_id = base + ".watchkitapp"
    widget_label = "Fighter BETA Timer" if variant == "beta" else "Fighter Timer"
    watch_label = "Fighter BETA Watch" if variant == "beta" else "Fighter Watch"
    app_info = info(app, base, label, version, variant)
    widget = app / "PlugIns/TimerWidget.appex"
    info(widget, widget_id, widget_label, version, variant)
    sync_identity.verify(app / "capacitor.config.json", variant, base, label)
    marker = json.loads((app / "public/fighter-product.json").read_text())
    require(marker["variant"] == variant and marker["bundleId"] == base, "Wrong packaged web marker")
    if commit is not None:
        require(marker.get("commit") == commit, "Wrong source commit in packaged web marker")
    require((app / "public/index.html").is_file(), "Missing bundled app")
    require((app / "PrivacyInfo.xcprivacy").is_file(), "Missing privacy manifest")
    require(not (app / "public/sw.js").exists(), "Unexpected web service worker in native app")
    require(not (app / "public/registerSW.js").exists(), "Unexpected web registration script in native app")
    watch_apps = sorted((app / "Watch").glob("*.app")) if (app / "Watch").is_dir() else []
    if require_watch:
        require(len(watch_apps) == 1, "Expected exactly one embedded Watch app")
    require(len(watch_apps) <= 1, "More than one Watch app in phone bundle")
    if signed:
        check_signature(app, base, health=True)
        check_signature(widget, widget_id)
    if watch_apps:
        watch = watch_apps[0]
        watch_info = info(watch, watch_id, watch_label, version, None)
        require(watch_info.get("WKCompanionAppBundleIdentifier") == base, "Watch paired to wrong iPhone product")
        # Apple lists audio under UIBackgroundModes, never WKBackgroundModes.
        wk_modes = watch_info.get("WKBackgroundModes", [])
        require("workout-processing" in wk_modes and set(wk_modes) <= {"workout-processing", "self-care", "mindfulness", "physical-therapy", "alarm", "underwater-depth"}, "Invalid Watch workout background mode")
        require("audio" in watch_info.get("UIBackgroundModes", []), "Watch audio mode missing from UIBackgroundModes")
        extensions = list((watch / "PlugIns").glob("*.appex"))
        require(len(extensions) <= 1, "Unexpected extra Watch extension")
        if signed:
            check_signature(watch, watch_id, health=not extensions)
        if extensions:
            extension = extensions[0]
            e = plistlib.loads((extension / "Info.plist").read_bytes())
            require(e.get("CFBundleIdentifier") == watch_id + ".watchkitextension", "Watch extension crossed product IDs")
            require(e.get("CFBundleVersion") == version and e.get("CFBundleShortVersionString") == "1.0", "Watch extension version mismatch")
            require(e.get("NSExtension", {}).get("NSExtensionAttributes", {}).get("WKAppBundleIdentifier") == watch_id, "Watch extension paired to wrong Watch app")
            if signed:
                check_signature(extension, watch_id+".watchkitextension", health=True)
    print(f"PASS packaged {variant}: {base}, widget, {len(watch_apps)} Watch app(s), build {version}")

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("app", type=Path)
    p.add_argument("variant", choices=sync_identity.PROFILES)
    p.add_argument("version")
    p.add_argument("--commit")
    p.add_argument("--require-watch", action="store_true")
    p.add_argument("--signed", action="store_true")
    args = p.parse_args()
    verify(args.app, args.variant, args.version, commit=args.commit, require_watch=args.require_watch, signed=args.signed)
