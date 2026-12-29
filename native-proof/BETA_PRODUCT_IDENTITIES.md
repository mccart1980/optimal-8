# Two local-only products, one source tree (29 December 2026)

## Why two identities

The current installed app (private TestFlight Build 4, version 1.0, exact source
`6b65288ec518aacfccf41714d26b2d6f5010d332`) must stay the personal product.
Updating that product preserves its app container. The DEVELOPMENT BETA is a
different app, not a TestFlight build group for the same bundle identifier.
Installing/updating/removing the development beta cannot replace the personal
product. A TestFlight group alone cannot provide this side-by-side isolation.

| | Personal (existing) | Development beta (new, proposed) |
|---|---|---|
| Home screen label | Optimal Fighter | Fighter BETA |
| iPhone ID | com.optimalfighter.training | com.optimalfighter.training.beta |
| Widget ID | com.optimalfighter.training.TimerWidget | com.optimalfighter.training.beta.TimerWidget |
| Widget label | Fighter Timer | Fighter BETA Timer |
| Watch target (planned companion) | com.optimalfighter.training.watchkitapp | com.optimalfighter.training.beta.watchkitapp |
| Watch label | Fighter Watch | Fighter BETA Watch |
| Watch extension (only if required by selected architecture) | com.optimalfighter.training.watchkitapp.watchkitextension | com.optimalfighter.training.beta.watchkitapp.watchkitextension |
| Proposed first next build | 1.0 (5) | 1.0 (1), separate App Store Connect record |
| Native records | Existing app's private container | New private container, synthetic data only |
| Account keychain service | com.optimalfighter.training.account (unchanged) | com.optimalfighter.training.beta.account, default access group only |

The original web app, main, original TestFlight record, and owner data are
untouched. This branch only provides development configuration, source checks,
and an unsigned simulator proof. No credentials, Apple registration,
provisioning, signing, or upload has been performed by this branch.

Native Application Support/FighterRecords/records-v1.json exists inside each
app's OS-protected sandbox. Keeping the folder name and personal ID fixed is
intentional for the in-place upgrade. No shared app group, keychain access
group, iCloud container, or online account/backup endpoint is required. The
build wrapper refuses account URLs, StoreKit catalogues and dev coach panels.
The beta's native StoreKit bridge also refuses all calls. Manual file export
and chosen import are explicit data transfers; use **only invented fixtures**
for beta. The personal migration must be separately proven through actual
import UI and offline reopen before importing the owner's actual archive.

Apple Health is a separate, system-wide data store. Different bundle
identifiers do not create a synthetic Health database. Do not write health
samples or save workouts from the development beta. A temporary Watch workout
used to obtain live readings must be discarded rather than saved in Health
until an explicit real-data export policy is agreed. Pair each Watch app
only to its own iPhone product. Strap pairing and sensor sessions must be
owned by the selected app and stop when the user stops testing; do not silently
combine sources or run the two apps' measurement sessions simultaneously.

## Development build/proof

Install the pinned dependencies on a checkout of the desired exact commit.
The wrapper stamps the generated Capacitor config and bundled web marker. It
does not change the checked-in default Capacitor profile or live web output.
The native project defaults are personal; explicit beta xcconfig overrides
all target identities. The preflight Xcode build phase refuses a mismatched
configuration or stale beta web bundle.

    npm ci
    node native-proof/sync-beta.mjs personal
    xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
      -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
      -derivedDataPath /tmp/fighter-personal-proof CURRENT_PROJECT_VERSION=5 \
      CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build
    python3 native-proof/verify-product.py /tmp/fighter-personal-proof/Build/Products/Debug-iphonesimulator/App.app personal 5 --commit "$(git rev-parse HEAD)"

    node native-proof/sync-beta.mjs beta
    xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
      -xcconfig ios/DevelopmentBeta.xcconfig \
      -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
      -derivedDataPath /tmp/fighter-development-proof CURRENT_PROJECT_VERSION=1 \
      CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build
    python3 native-proof/verify-product.py /tmp/fighter-development-proof/Build/Products/Debug-iphonesimulator/App.app beta 1 --commit "$(git rev-parse HEAD)"

Do not run the two sync commands concurrently in the same checkout. Sync each
again immediately before its build. The wrapper sets `FIGHTER_PRODUCT_VARIANT`
and `VITE_FIGHTER_PRODUCT_VARIANT` (personal or beta), allowing the separately
owned app UI to mark the development copy unambiguously. It leaves the
adaptive athlete enablement flag to Claude's approved native-only switch;
the current identity branch does not activate adaptive training. No claim
that the new plans work on a native phone until that integration is proven.

When the Watch companion target is integrated, it must use
`$(FIGHTER_WATCH_BUNDLE_ID)` for PRODUCT_BUNDLE_IDENTIFIER,
`$(FIGHTER_PHONE_BUNDLE_ID)` in WKCompanionAppBundleIdentifier,
`$(FIGHTER_WATCH_DISPLAY_NAME)` for display name, and a Watch extension
(if any) must use `$(FIGHTER_WATCH_EXTENSION_BUNDLE_ID)` and parent Watch ID.
Pass the same command-line CURRENT_PROJECT_VERSION to all targets; do not
hard-code conflicting embedded build numbers. Require `--require-watch`
in the exact integrated packaged proof once Watch embedding exists. Keep
the phone's existing Info.plist ID/label variables while adding sensor
permissions. Identity code owns no sensor plugin registration.

The new workflow `native-product-isolation-proof.yml` triggers only on
`fighter-native-beta-identity`. It builds the old exact Build 4, then
unsigned personal Build 5 and development beta Build 1, launches them in
a disposable iPhone simulator, verifies distinct private data paths and
synthetic records, and uninstalls/reinstalls the development beta while
checking the personal records survive. It intentionally does not test
physical watch pairing, live Bluetooth radio, HealthKit permissions or
real-user history. Update its branch trigger on the exact joint candidate
once the owners integrate the adaptive gate and sensor targets. Re-run
the whole native proof; no hand-wave from an earlier source tree.

## Owner-gated signing / TestFlight preparation (NOT executed)

1. Complete exact integrated native simulator/product verification, all
   regression/safety gates, actual production native adaptive journey,
   synthetic import and failed-import checks, then separately build **unsigned**
   device Release archives for both identities using the verified sync
   wrapper and explicit config/versions. Check packaged bundle identity,
   embedded widget and Watch (use `--require-watch`), device arm64/platform
   using `lipo`/`vtool`, offline assets, and the same exact SHA. Never substitute
   a development Vite build. A simulator result does not prove sensor behavior.
2. Request owner's explicit approval for creation of the new **development
   beta** Apple IDs and app record. Only after approval: register exact
   explicit beta phone ID, widget ID, Watch ID and the extension ID only if
   actually used. The personal phone/widget IDs already exist; register its
   Watch ID if absent with the same approved scope. Enable HealthKit on
   only the phone and Watch targets needing it; inspect exact entitlements
   and capabilities. No shared app group or keychain group. Do not modify
   or revoke any existing personal certificate/profile to make room.
3. Create a separate iOS App Store Connect record with the proposed name
   **Optimal Fighter Development Beta**, unique SKU
   `OPTIMAL-FIGHTER-BETA-IOS-001`, and beta phone ID. Verify availability;
   do not modify or delete the existing Optimal Fighter record. Add an
   internal-only development beta tester group for Ian, with automatic
   distribution off. Existing personal Ian-only group stays unchanged.
   The companion Watch is embedded under its own paired iOS application's
   record; it is not a replacement for the phone ID.
4. Prepare a distinct owner-gated protected signing branch/environment
   for development beta, e.g. `fighter-testflight-development-beta` /
   `Fighter-testflight-development-beta`, with only that branch allowed and
   owner approval for jobs. Keep existing
   `fighter-testflight-private` / `Fighter-testflight-private` isolated.
   The current signer is pinned to Build 4, exact old source, app/widget IDs
   and inventory of builds 1–3, uses internal-only export and manual
   provisioning with ephemeral signing material. **Do not edit or run that
   old workflow.** Prepare revised, exact pinned, isolated manual
   workflows only after the combined candidate and owner scope are agreed.
   Do not auto-trigger on pushes. No API key, secrets, certificate or
   provisioning files go into the source tree, logs, artifacts, or chat.
5. After separate explicit owner approval of the exact tested artifacts
   and upload, use approved valid distribution identity/profile for each
   bundle. Sign each nested Watch extension (if applicable), Watch app,
   widget, then phone in correct order. Reuse an authorized valid
   certificate when possible; never revoke an existing one without
   separately describing the consequences and obtaining approval.
   Verify codesign and decoded per-bundle provisioning profiles, exact team
   + bundle application identifiers, only own keychain group, absence of
   shared storage groups, HealthKit where required, no debug entitlement.
   `verify-product.py --signed --require-watch` is a read-only release
   guard, not a signer. Verify distinct App Store app record and current
   private build/delivery inventory before each upload; stop on duplicate or
   ambiguity. Require internal-only TestFlight export; no external release,
   production App Store submission, or automatic distribution.
6. On a physical paired iPhone/Watch: install both **visible** app labels
   without uninstalling the personal copy; confirm two unrelated
   storage containers; test actual data import with copy and no mutation
   of original; verify each Watch app pairs only to intended phone product,
   chest-strap exclusivity/reconnection, HR/HRV readings, actual timers with
   phone locked, permissions denied gracefully. Never claim a working
   physical connection/accuracy from the unsigned simulator.

Apple primary references:
- Bundle identifiers and Watch pair keys: https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleidentifier
- Watch companion migration: https://developer.apple.com/documentation/technotes/tn3157-updating-your-watchos-project-for-swiftui-and-widgetkit
- Default keychain isolation/access groups: https://developer.apple.com/documentation/security/sharing-access-to-keychain-items-among-a-collection-of-apps
- Separate App Store record creation: https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app
