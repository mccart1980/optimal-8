# Apple Fitness workout export (development candidate)
 
Only the personal iPhone and Watch bundle identities are eligible. There is no
iPhone HealthKit workout writer: the Watch owns the single live session. Settings
connection tests, wrist diagnostics, historical/imported logs, the test beta and
early-stopped workouts do not save Fitness workouts. Per-workout consent is off
by default. The user must start a live linked session on Watch, and complete the
actual fixed or adaptive workout on iPhone; an unsuccessful training record save
does not authorize export. The Watch session is logged as Other/mixed training
with its real collection duration. No app-estimated calorie, HR, distance or
coverage sample is added by this feature. Apple's own device measurements and
Fitness ring credit are governed by HealthKit and system permissions.
 
The phone sends only a matching completion command to a currently reachable
Watch. At the finish it waits up to 12 seconds for a Watch that has dropped out
of reach, then stops without a save. iOS closing the phone app mid-workout is a
break in the phone's record, not in the Watch's workout, so it does not cancel
the save; a pause or error on the Watch does. A stale command (more than 15 seconds), mismatch, diagnostic stop, paused/
interrupted collection or denied permission fails closed. A durable exclusive
reservation is written before any HealthKit finish call. An ambiguous save
result is never automatically retried. The same opaque per-workout identifier
and sync version 1 are attached to HKMetadataKeySyncIdentifier and
HKMetadataKeySyncVersion, per Apple's HealthKit deduplication contract:
https://developer.apple.com/documentation/healthkit/hkmetadatakeysyncidentifier
and https://developer.apple.com/documentation/healthkit/hkworkoutbuilder/finishworkout(completion:).
A phone or Watch reinstallation must not be used as a workaround for an
uncertain save.
 
## Required paired-device release evidence (not yet tested)
1. Personal Gym: complete readiness, Start Workout Monitoring, select Apple
   Watch, explicitly select Apple Fitness consent, open Fighter on Watch and
   start. See fresh HR. Complete all required work and end the workout while
   the Watch is reachable. Watch reports success; verify one Workout in
   Fitness/Health, source and start/end, and observed system ring credit. Never
   start Apple Workout in parallel.
2. Repeat a standalone Settings capture (no consent offered), wrist diagnostic,
   beta workout, phone early End Anyway, Watch STOP, and permission denial.
   Verify no new Fitness Workout from each. Preserve local training records.
3. Complete while disconnected; verify no late Fitness write. Restart phone
   and Watch mid-workout; no recovery/export replay. Repeated close messages
   and a repeated request for the same exact workout do not produce duplicates.
4. Confirm optional capture remains off for the next workout. Change Apple
   Health write authorization, and verify denied write is clear.
 
The pure model and UI tests check guardrails; actual watchOS/HealthKit writes,
ring credit, physical connection and Health permissions still require hardware.
