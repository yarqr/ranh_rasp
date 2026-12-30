import json, pathlib, subprocess, sys, tempfile, unittest

SCRIPT = pathlib.Path(__file__).parent.parent / ".github" / "publish.py"


class PublishTest(unittest.TestCase):
    def test_responses(self):
        lessons = {"2027-01-11": {"lessons": [{"subject": "Математика"}]}}
        cases = [("ok", lessons, True), ("ok", {}, True), ("error", {}, False), ("ok", [], False),
                 ("ok", {"2027-01-11": {"items": []}}, False), ("ok", {"2027-01-11": []}, False),
                 ("ok", {**lessons, "2027-01-12": {}}, False)]
        for status, schedule, published in cases:
            with self.subTest(status=status, schedule=schedule), tempfile.TemporaryDirectory() as tmp:
                raw, target = pathlib.Path(tmp, "raw.json"), pathlib.Path(tmp, "out.json")
                raw.write_text(json.dumps({"status": status, "schedule": schedule, "extra": 1, "message": "no group"}), encoding="utf-8")
                run = subprocess.run([sys.executable, SCRIPT, raw, target, "2027-01-24"], capture_output=True)
                self.assertEqual(run.returncode == 0, published)
                self.assertEqual(target.exists(), published)
                if status == "error":
                    self.assertIn(b"no group", run.stderr)
                if published:
                    out = json.loads(target.read_text(encoding="utf-8"))
                    self.assertEqual(out["schedule"], schedule)
                    self.assertEqual(out["range_end"], "2027-01-24")
                    self.assertNotIn("extra", out)


if __name__ == "__main__":
    unittest.main()
