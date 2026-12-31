# Morning Scan (private development)
Base: the uploaded personal Build 7 / beta Build 3 source dc8a1a7.
The owner saw a recorded H10 HRV of 10.4 ms, not a sensor-lock error; the prior form disallowed editing observed values. This does not establish the physical value's accuracy.

## Daily scan
- Single Start Scan from fixed/adaptive Morning Check, remembered source and explicitly selected morning strap; no silent substitution. Waiting timer shell is visibly paused until fresh RR arrive.
- 60 seconds settle, then 120 seconds recording; boundary packet discarded. Beat activity shows observed intervals, not an ECG. HRV is calculated only once the full recording ends; missing data, changed source, stale callbacks, contact loss or incomplete scan require retake.
- Existing manual readings are protected; successful complete measurement is reviewed before saving. Save shows Recorded, with expandable method/connection details. Training/readiness remains unchanged.
- Apple Health is today's recorded resting HR and SDNN, not a live strap scan. No source mixing. Quick protocol tagged in daily records and charts; legacy 5-minute reference stays available under Settings. Neither series is treated as physiologically equivalent or used to drive readiness.
- Evidence: https://pmc.ncbi.nlm.nih.gov/articles/PMC5554345/ supports 1+2 minute resting RMSSD for seated or supine athletes; not a validation of this app, H10 transmission, or Ian's personal values. Compare matched posture, time and source over several mornings with a longer reference. No readiness decisions based on this unvalidated observation.

Physical follow-up: pair H10 on first use, reopen and verify remembered pairing; after 60+120 seconds use readings; test contact loss, cancellation, source change, missing HRV, no false successful output. Compare with independent reference capture; no simulated accuracy claim.
