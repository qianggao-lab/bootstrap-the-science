import unittest

from scripts.check_intake import target_problem


class AttemptRoutingTests(unittest.TestCase):
    def test_selected_problem_survives_title_edits(self):
        body = "### Problem ID\n\nP-001\n\n### Prior-attempt review\n\n- [x] Reviewed"
        for title in ("[Attempt P-005] Copied title", "A descriptive title"):
            with self.subTest(title=title):
                self.assertEqual(target_problem({"title": title, "body": body}), "P-001")

    def test_older_title_only_submission(self):
        self.assertEqual(target_problem({"title": "[Attempt P-005] Energy check", "body": None}), "P-005")

    def test_solution_report_uses_its_own_workflow(self):
        body = "### Problem ID\n\nP-005\n\n### Solution and attribution\n\nCandidate resolution"
        self.assertIsNone(target_problem({"title": "[Solution P-005] Proof", "body": body}))
