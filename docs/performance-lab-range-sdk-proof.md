# UWB range SDK proof — development only

Actual Nearby Interaction API implementation isolated from the signed app and separate Watch HR test. The next step toward a physical diagnostic is integrating this native coordinator into paired phone/Watch test targets with explicit UI start and stop at both ends, paired Watch Connectivity token transport (verified local peer, no external server), appropriate usage descriptions, and a safe reference course. This proof alone does not connect devices or ship a feature.

- Runtime checks standard precise distance capability and both peers' extended capability; explicit start and bounded 120-second trial. Unsupported extended peer ends the trial rather than silently selecting standard. Select a new standard test explicitly.
- Short-lived secure-archived NIDiscoveryToken only for intended peer via external paired transport; caller must bind trial UUID and actual verified peer. NISession is not authentication. No log/storage/search/broadcast of tokens. No camera assistance or background workaround.
- One NISession, compare matching NINearbyObject discovery token, capture radial distance or nil at actual uptime receipt (not sensor timestamp, not signed lane or ground distance). No stale distance after nil, suspension or timeout. Suspension recorded and observer can see resume; peer removal or invalidation ends trial. Bounded in-memory observation list with invalid/unavailable/suspended/removal events and timestamp, no route or health data saved. Mean valid callback separation is descriptive, not actual sample rate/latency. No estimated ground distance, voice cues or training records.
- Physical reference tests: standard vs extended reach, line of sight, wrist lowered, screen dim/lock; measure update interval, missing coverage, acquisition loss, orientation; repeat against independent ground markers. No physical/range claims from SDK typecheck. Prove wrist-down continuity before geometry or sprint cues; compare protected phone at finish, at start, or about 3 m beyond it and to the side. The beyond-finish anchor has better-conditioned end geometry at the cost of more acquisition range. Test wrist-down while frontmost/inactive separately from truly backgrounded app even in a workout, and test iPhone lock separately. Log actual cue onset, missed and duplicate cues separately.
- The distance-reference-proof.js module remains the separate reference analysis. Validate timing/geometry and accepted error budgets before automated logging or audio.

Unsigned Mac job runs pure Swift receipt-ledger fixtures and typechecks exact native NearbyRangeDiagnostic source against iOS17 and watchOS10 simulator SDK targets. No signed target, certificate, bundle registration, Apple Health writes, or production app changed. Linux cannot execute Swift/Xcode; SDK CI still required. No physical UWB accuracy claim.

Apple official sources:
https://developer.apple.com/documentation/nearbyinteraction/extending-advanced-direction-finding-and-ranging
https://developer.apple.com/documentation/nearbyinteraction/implementing-proximity-based-interactions-between-a-phone-and-watch
https://developer.apple.com/documentation/nearbyinteraction/initiating-and-maintaining-a-session
https://developer.apple.com/documentation/nearbyinteraction/nisessiondelegate/sessionwassuspended(_:)
https://developer.apple.com/design/human-interface-guidelines/nearby-interactions
