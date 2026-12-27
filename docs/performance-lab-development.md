# Fighter Performance Lab — isolated technical proof, 27 December 2026
This is development-only; Build 4 and the live web app are not changed. Goal: connect the devices directly rather than ask athletes to move numbers across apps.

1. Native Apple Health read-only integration already exists for resting HR, SDNN HRV and body mass. Keep explicit permissions, timestamp, source and missing-data handling. Add a watchOS companion and mirrored workout for actual live heart rate, session duration, zones and recovery. Apple Watch hardware and OS limitations must be tested with the athlete's real watch.
2. Direct chest strap through Core Bluetooth HRS (0x180D, 0x2A37). Explicit scan, selected device, connection-state and contact feedback; not all HR sensors transmit RR intervals. The HRS parser is isolated and tested with synthetic packets. Never manufacture intervals, include contact-loss measurements, or claim that a sensor reports more than it does. Raw RR is not normal-to-normal (NN) evidence; independent quality validation must occur before any displayed fitness HRV estimate. The calculation proof only accepts explicitly NN-validated 5-minute continuous synthetic examples, no interpolation or comparison with SDNN. Record source, observer protocol, duration, quality, and measurement date. Separate health metrics from account/coach backup or sharing until deliberate privacy review.
3. Bar speed: use calibrated fixed camera side-on and actual measured scale/time, stable bar identification, start/end rep and range criteria, and confidence; omit unreliable results. Compare against an independent reference device across lifts, loads, angles, lighting and frame rates before showing velocity-loss decisions. Watch wrist motion is not bar velocity. Support hardware sensors only through verified interfaces. Never use unvalidated readings to change training load.
4. Testing: pure synthetic parser/quality gates first, real native BLE bridge connection + reconnect/cancel tests on physical devices, Apple Watch mirroring lock-screen test, then independently validated bar velocity. Manual/no wearable remains functional, no diagnostic claims. No real personal data, paid integration, sharing, or rollout in this proof.

Primary references:
- Apple HealthKit workout sessions: https://developer.apple.com/documentation/healthkit/hkworkoutsession
- Apple HealthKit HRV method: https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier/heartratevariabilitysdnn
- Bluetooth SIG Heart Rate Service: https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/HRS_v1.0/out/en/index-en.html
- Core Bluetooth: https://developer.apple.com/documentation/corebluetooth/cbcentralmanager
- HRV standards: https://doi.org/10.1161/01.CIR.93.5.1043
- Vision sports analysis example (not a VBT validation): https://developer.apple.com/documentation/vision/building-a-feature-rich-app-for-sports-analysis
- Health data permission, privacy, and distribution: https://developer.apple.com/documentation/healthkit and https://developer.apple.com/app-store/review/guidelines/
