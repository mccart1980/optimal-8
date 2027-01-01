# Fixed-workout first-two diagnostic history proof

Development-only, not wired to a product screen. This proves a read-only join of private Watch summary and exact existing fixed workout log. The joined diagnostic never substitutes fastest-two, never fills a missing exercise, never derives a load recommendation, and never claims measured bar velocity. Do not connect to athlete-facing progress until the release owner considers the evidence and scope.

The join requires current sensor profile, exactly one linked candidate per target, explicit complete gap-free source, correct fixed date/day key and exercise identity, exact actual logged weight and integer rep count, completed set and original session timing bounds. No manual timestamp inference or reused historical rows. The numerical result is chronological first-two only and inherits unverified diagnostic status. Historical chart series group identical exercise, set index and load; no trend across different weights. Missing, edited, ambiguous and invalid attempts never become zero-speed points.

Synthetic tests cover exact mean, weight/rep/date mismatch, absent times, capture loss, editing, wrong profile/lift and duplicate attempts. Actual wearable speed remains unvalidated, and no actual user file is present in the branch.
