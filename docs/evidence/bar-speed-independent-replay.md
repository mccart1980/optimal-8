# Independent native motion replay
Development only. No data collection, account changes, fitness writes, or prescription changes. No new numerical accuracy claim.

## Exact detector, blind to the answer
The existing pure Swift proof now also runs the actual Watch detector against external de-identified motion traces. It takes no expected repetition count or criterion velocity, writes predictions only, reports input/resampled totals, input timestamp gaps, maximum interval, separate motion-anchor losses and the experimental withholding status. A detector loss event withholds experimental estimates; legacy end times after an input gap are not suitable for wall-clock reference matching. Count those attempts as withheld, not as successful zero-rep sets. Keep answer labels in a different file, independently matched after prediction. Never upload an athlete's private recordings to CI or commit them to a repository.

Compile on a Mac using the same Swift sources as the native contract:
```
swiftc ios/App/Shared/FighterWristTrial.swift ios/App/Shared/FighterWatchPacket.swift native-proof/bar-speed/main.swift -o /tmp/fighter-replay
/tmp/fighter-replay native-proof/bar-speed/sets.json
/tmp/fighter-replay --replay /private/path/cases.jsonl > /private/path/predictions.jsonl
```

Each JSON line is `{"caseId":"anonymous-case-1","lift":"bench","samples":[[0,0.0,0.02,0,-1,0],[0.01,0.01,0.01,0,-1,0]]}`. The example only illustrates schema; it is not a lift. Each motion row has timestamp seconds, upward linear acceleration m/s², rotation magnitude rad/s, and three components of unit gravity direction. Supported lifts: bench, squat and tbdl. Preserve real timestamps, including gaps. An adapter for another device is explicitly a domain-shift stress test, not Watch validity.

## Release gate
Freeze detector first, partition participant identities before tuning, and separately report by actual lift, load, speed and device. Target exact rep boundaries with independent reference, not total candidate counts alone. Predeclare a timing tolerance and use one-to-one matching. Count missed reps, false reps, false sets on non-lifting controls, failed starts, unsupported data and gaps. Require first two chronological concentric reps to match reference, including a count-correct rack-out false rep replacing a missed real first rep; include slow reps, paused reps, rack/re-rack, grip changes, single cycles, walking and other ordinary arm motion. No new training guidance until calibrated simultaneous bar-position/velocity measurements agree. Existing experimental numbers remain separate from the linked workout record.

## Additional exploration (31 December)
Source: Morris et al., RecoFit (2014), original Microsoft Exercise Recognition from Wearable Sensors dataset; CDLA-Permissive-2.0. https://github.com/microsoft/Exercise-Recognition-from-Wearable-Sensors

A 50 Hz forearm-sensor data adaptation with estimated gravity and interpolation was split deterministically by participant into 40 exploratory fitting and 27 evaluation people (not new Apple Watch data; some source data had been explored before this split). No target count provided to the detector. In the held-out-participant evaluation, 56 adjacent exercise traces and 114 negative mode trials: the existing replica produced MAE 3.321 reps/set, 20 exact, 40 within one, 8 false trials. A 720-combination threshold search selected on fitting people alone produced MAE 3.054, 19 exact, 40 within one, 7 false trials on the held-out participants. Not enough improvement to change the detector. Retained previous code. These are different sensor placement, movement variants and a Python adaptation, not shipping Swift accuracy or true bar velocity; no rep timestamps, no actual trap-bar reference. No raw data or personal records included.

For independent reference labels, score offline using `python native-proof/bar-speed/score_replay.py --self-test`, then `--labels /private/path/labels.jsonl --predictions /private/path/predictions.jsonl --tolerance-s 0.15 --channel experimental`. The example tolerance is not a release acceptance threshold: choose and freeze it based on the actual reference clock before testing. A labels line is `{"caseId":"anonymous-case-1","lift":"bench","repEndS":[1.2,3.4]}`. No onset or criterion velocity claimed by this time-only scorer. Failures and withheld attempts remain in the denominator. The same-count rack-out/missed-first-rep fixture fails first-two identity.
