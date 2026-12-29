"""Check identity metadata before Xcode compiles a local app (no signing)."""
import argparse
import json
from pathlib import Path

PROFILES = {
    "personal": ("com.optimalfighter.training", "Optimal Fighter"),
    "beta": ("com.optimalfighter.training.beta", "Fighter BETA"),
}

def require(condition, explanation):
    if not condition:
        raise ValueError(explanation)

def verify(path: Path, variant: str, bundle_id: str, label: str) -> None:
    require((bundle_id, label) == PROFILES[variant], "Project product identity mismatch")
    cfg = json.loads(path.read_text())
    require(cfg.get("appId") == bundle_id and cfg.get("appName") == label, "Run the matching native sync before building")
    require(cfg.get("webDir") == "dist-native", "Unexpected web bundle")
    require(not (cfg.get("server") or {}).get("url"), "Remote WebView is forbidden")
    require(not (cfg.get("plugins") or {}).get("LiveUpdates"), "Live updates are forbidden")
    marker_path = path.parent / "public/fighter-product.json"
    if marker_path.is_file():
        marker = json.loads(marker_path.read_text())
        require(marker["variant"] == variant and marker["bundleId"] == bundle_id, "Stale web product: run the matching native sync")
    elif variant != "personal":
        raise ValueError("Development beta requires explicit native sync (node native-proof/sync-beta.mjs beta)")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("config", type=Path)
    parser.add_argument("variant", choices=PROFILES)
    parser.add_argument("bundle_id")
    parser.add_argument("label")
    a = parser.parse_args()
    verify(a.config, a.variant, a.bundle_id, a.label)
    print(f"PASS local native product identity: {a.variant} ({a.bundle_id})")
