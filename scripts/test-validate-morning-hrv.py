import importlib.util,unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location("audit",Path(__file__).with_name("validate-morning-hrv.py"));audit=importlib.util.module_from_spec(spec);spec.loader.exec_module(audit)
class Proof(unittest.TestCase):
    def test_known_pair(self):
        # 120 actual seconds and 102 BLE ticks of variation between consecutive beats.
        ticks=[973,1075]*60
        d={"schema":"fighter-morning-rr-audit-v1","protocol":"resting-two-minute-uncorrected-rr-v1","ticksPerSecond":1024,"quality":"uncorrected-display-only","rrTicks":ticks,"intervalCount":120,"recordElapsedMs":120000,"observedMs":120000,"reportedRmssdMs":102*1000/1024,"reportedRestingBpm":60}
        result=audit.verify(d,[t*1000/1024 for t in ticks]);self.assertTrue(result["calculation_pass"]);self.assertTrue(result["reference"]["proposed_agreement_pass"])
        result=audit.verify({**d,"reportedRmssdMs":15.5});self.assertFalse(result["calculation_pass"])
        missing=audit.verify(d,[1000]*119)["reference"];self.assertFalse(missing["proposed_agreement_pass"]);self.assertEqual(missing["minimum_unmatched_intervals"],1)
        with self.assertRaises(ValueError):audit.verify({**d,"rrTicks":ticks[:-1]})
        self.assertFalse(audit.verify(d,[1000]*120)["reference"]["proposed_agreement_pass"])
        # Deleting one beat and duplicating its neighbour can preserve count, coverage and similar aggregate metrics.
        ref=[t*1000/1024 for t in ticks];ref[50]=ref[51];sub=audit.verify(d,ref)["reference"];self.assertFalse(sub["proposed_agreement_pass"]);self.assertEqual(sub["positionally_unmatched_intervals"],1)
        for lost in (1,2,3):
            dropped=[1024]*(120-lost);rr=[t*1000/1024 for t in dropped];a=audit.independent(rr);c={**d,"rrTicks":dropped,"intervalCount":len(dropped),"observedMs":a["observed_ms"],"reportedRmssdMs":a["rmssd_ms"],"reportedRestingBpm":a["mean_hr_bpm"]};report=audit.verify(c,[1000]*120);self.assertTrue(report["calculation_pass"]);self.assertFalse(report["coverage"]["complete_beat_reception_proven"]);self.assertFalse(report["reference"]["proposed_agreement_pass"])
if __name__=="__main__":unittest.main()
