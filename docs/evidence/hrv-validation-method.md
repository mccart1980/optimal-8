# Private HRV validation protocol
Code and synthetic examples only. Never attach a real measurement file to a repository, issue, PR, or crash report. This is not a medical device or clinical validation.

## What is compared
- Daily chest-strap scan: one minute settle, exactly two minutes measured, accepted ordered RR ticks (BLE units 1/1024 second), mean rate from observed beat durations, uncorrected RMSSD in milliseconds. Apple Health SDNN and Elite HRV's 0–100 transformed score are different metrics. Elite HRV also supplies raw RMSSD, with its own artefact cleaning. Compare the same metric, window, and preprocessing.
- Opt-in only in the development beta: expand Connection details and enable the one-scan comparison checkbox. Start Scan; after completed measurement expand Validation file and export before Use these readings. This file contains only ordered ticks and summary, no account, device ID or wall-clock time. It is held temporarily in memory and discarded on save, retake, interruption or leaving the screen. Share only privately with the owner or an authorised reviewer.
- Compare the same samples independently: `python scripts/validate-morning-hrv.py /private/file.json`. This frame-level arithmetic gate tolerates at most 0.1 ms RMSSD, 0.1 bpm, and 0.1 ms accumulated duration discrepancy. This verifies calculation, not sensor accuracy or detection of normal beats.
- Compare a simultaneously captured independent reference (H10 dual BLE to separate device where possible, or ECG reference under qualified oversight). Use controlled seated/supine posture, usual breathing, same morning and time window; export uncorrected RR in ms one per line, align exact same ordered beats outside the script. `--reference-ms /private/matched.txt`. Proposed engineering pass: at least 95% within 2 ms, RMSSD difference <= max(2 ms, 5% reference), HR difference <= 1 bpm for each of at least 3 clean matched mornings. Report unmatched beats and invalid captures, don't cherry-pick. Missing/extra beats fail the exact-window comparison. If same-window capture unavailable, sequential comparisons are exploratory only.
- Deliberate contact loss, missing packets, source change and pause must reject the capture. Don't turn raw intervals into a normal-beat or arrhythmia diagnosis. Keep all training/readiness recommendations independent until a separate approved validated method/baseline passes; do not mix reference and short scan histories.

Evidence:
- Elite HRV's score and raw RMSSD definitions: https://help.elitehrv.com/article/54-how-do-you-calculate-the-hrv-score
- Elite HRV raw RR export: https://help.elitehrv.com/article/49-exporting-raw-r-r-intervals-or-interbeat-intervals-ibis
- Polar H10 dual BLE: https://support.polar.com/uk-en/can_i_pair_h10_with_several_devices
- H10 comparison with ECG at rest/exercise, not our app's implementation: https://pmc.ncbi.nlm.nih.gov/articles/PMC9459793/
- Resting athlete short RMSSD methodology: https://pmc.ncbi.nlm.nih.gov/articles/PMC5554345/
