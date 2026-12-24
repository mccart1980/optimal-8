# Optimal Fighter — Plan B, native iPhone foundation

Base: production Revision 15 (0a4edb9). This branch is isolated from the live web app. This is a development build, not an App Store or TestFlight release, and it is not signed for installation on an actual iPhone.

## Milestone 1 — proof of native packaging and record safety

- The Capacitor iOS target bundles the existing approved React interface, programmes, media and sounds locally; no link to a hosted web app is required for app boot. The separate Vite native build uses root URLs and excludes PWA service-worker update behaviour. The web target keeps the same URL and PWA behaviour.
- Development bundle initially includes all existing public assets so no exercise falls back to a missing local clip. Source assets are about 244 MiB; measure the built simulator app independently. This is not the final IPA/App Store download estimate. Before release, evaluate on-demand clip packs without dropping working web assets.
- Native records are stored separately in protected app-container Application Support, with a serial queue and atomic replacement. No automatic iCloud backup or remote upload. Corruption fails closed; local records are never replaced by defaults on a native read failure.
- Browser migration is through the existing export/import action, not an assumption that the web origin's data is visible in the native app. Native restore is a single transaction before its state changes. Synthetic restore/rollback tests and real simulator launch are required before inviting Ian to use an actual backup. Keep his installed PWA untouched.
- First-time athlete setup is available without an account; test this and restoring prior records separately. No accounts, authentication tokens, remote storage or subscription entitlements are active in this build.

## Next work and release gates

1. Native clock and cues: prototype now keeps a phase deadline across relaunch, skips elapsed phases without stale bells, requests opt-in end notifications using the existing bell, plays the three recorded tick/clacker/single-bell cues using native AVAudioSession, and requests native haptics and screen wake while training. Remaining: prove actual hardware, add Live Activity and native round-boundary cues, check locked screen and Bluetooth; simulator launch cannot prove those. End notifications can be silenced by Focus or notification settings. Other cue types continue using the existing engine.
2. Authenticated accounts and opt-in backup/sync: versioned atomic writes, user isolation, explicit conflict and offline states, encrypted transport and protected credentials, complete export/deletion/revocation. Use only synthetic records until a privacy-safe infrastructure is approved. Do not upload HealthKit data automatically.
3. Athlete onboarding: retain programme selection and working-max entry; assess user-specific defaults and optional data, separate new and migrated profiles, test two independent athletes.
4. App Store: review Apple guidelines (https://developer.apple.com/app-store/review/guidelines/), privacy labels/health-data rules (https://developer.apple.com/health-fitness/), account deletion (https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/), IAP and restore purchases. Draft privacy and training-safety information after the real data flow is chosen; no medical claims. Verify the approved bell, clacker and steel sound provenance, Minotaur art and name rights. No real purchases, enrollment, signs/keys or submission without Ian's separate authorization.
5. Native accessibility and hardware: airplane mode cold launch, interrupted save, force-quit, real haptics, music/Bluetooth/lock screen, large text/VoiceOver. TestFlight needs Apple Developer Program membership (https://developer.apple.com/programs/) and a signed build; no fee or submission has been authorized.

## Build and verify

`npm ci`, `npm run build:native`, `npx cap sync ios`. Xcode is required for compiling/running the iOS target. The GitHub public-repository macOS runner performs unsigned simulator builds and launches, with synthetic data only. Native development bundle can be regenerated, not committed. The local browser test adapter validates transaction semantics; the Swift proof independently exercises the real native file store. Do not describe either as a physical iPhone test.
