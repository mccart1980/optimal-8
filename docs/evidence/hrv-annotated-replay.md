# HRV engineering replay and private validation workflow

Reference: [PhysioNet Fantasia teaching subset (v1.0.0)](https://physionet.org/content/fantasia/1.0.0/subset/). The ten RR interval series are derived from visually reviewed resting ECG beat annotations at 250 Hz; see the [subset methodology](https://physionet.org/content/fantasia/1.0.0/subset/index.shtml). Iyengar N, Peng C-K, Morin R, Goldberger AL, Lipsitz LA. Age-related alterations in the fractal scaling of cardiac interbeat interval dynamics. Am J Physiol 1996;271:1078-1084. The teaching subset is used for engineering comparison, not a clinical study.

Reproducible offline command: `python scripts/validate-annotated-hrv.py <folder-of-O1..O5-Y1..Y5.txt>`.
The scripts take ten local source files (not redistributed), choose 200 predetermined nonoverlapping 3-minute windows at 5-minute offsets, simulate one-second Bluetooth notifications with 1/1024-second RR tick quantization, and replay the actual shipped JavaScript protocol decoder and settling/recording accumulator. A separate NumPy calculation uses the same expected beats and checks every tick, sample count, elapsed time, observed duration, RMSSD, and resting HR. It additionally compares tick-quantized to original ECG interval arithmetic. No user data or actual physiology is simulated in the app.

Exact released measurement code at f524aeb5b009769dc39f43ee22b17bd289e8fb94:
- 199 complete windows; 1 predetermined window too short (O4 at minute 95), included as explicit skip.
- All 199 captured, all audit exports matched exact tick sequence; 23,128 measured intervals.
- Independent RMSSD calculation difference: 0 ms; maximum HR difference: 1.42e-14 bpm.
- Maximum quantization-only RMSSD difference from original ECG-derived intervals: 0.149 ms; heart rate: 0.00524 bpm.
- No calculation mismatches. The independent data range of accepted RMSSD values was 7.40–165.79 ms; this range is a description of these inputs, not a normal range for people.

This proves arithmetic and the exact accepted-beat export on realistic reference inputs under controlled replay. It does **not** establish the Polar H10's signal quality, full Bluetooth delivery, true same-window agreement with a reference receiver on a physical phone, accurate outlier correction, or training decisions. The current scan remains foreground-only; a future background capture requires a native measurement protocol and actual paired-device validation, not merely suppressing the interruption guard. No automatic changes to readiness or load and no change to protocol.

The Beta-only Start Validation Scan is an explicit one-scan opt-in. The export button is the first result action, before saving or retaking; copying is available as an explicit alternative. Cancelled sharing leaves the trace available for retry. Regular scans and personal builds do not retain raw beat intervals. No upload, persistence or identity association with the raw data; user controls sharing.
