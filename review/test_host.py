import unittest
from unittest.mock import patch

from review.host import start_review


class DockerLauncherTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch("builtins.print"))
        self.spawn = self.enterContext(patch("review.host.subprocess.Popen"))
        self.spawn.return_value.poll.return_value = None
        self.ready = self.enterContext(patch("review.host.wait_for_service"))
        self.env = dict(GROQ_API_KEY="gsk_fictional", INKMYCV_GROQ_FREE_CONFIRMED="1",
                        PGPASSWORD="private-db", INKMYCV_REVIEW_TOKEN="stale", PORT="10000")

    def test_free_confirmation_and_key_are_both_required(self):
        for changes in ({"INKMYCV_GROQ_FREE_CONFIRMED": ""}, {"GROQ_API_KEY": ""}, {"GROQ_API_KEY": "invalid"}):
            env = {**self.env, **changes}
            start_review(env)
            self.spawn.assert_not_called()
            self.assertNotIn("GROQ_API_KEY", env)
            self.assertNotIn("INKMYCV_REVIEW_URL", env)
            self.assertNotIn("INKMYCV_REVIEW_TOKEN", env)

    def test_only_loopback_and_separate_secrets(self):
        start_review(self.env)
        args = self.spawn.call_args.args[0]
        self.assertEqual(args[args.index("--host") + 1], "127.0.0.1")
        self.assertIn("--no-access-log", args)
        child = self.spawn.call_args.kwargs["env"]
        self.assertEqual(child["GROQ_API_KEY"], "gsk_fictional")
        self.assertNotIn("PGPASSWORD", child)
        self.assertNotIn("PORT", child)
        self.assertNotIn("GROQ_API_KEY", self.env)
        self.assertNotIn("INKMYCV_GROQ_FREE_CONFIRMED", self.env)
        self.assertEqual(self.env["PGPASSWORD"], "private-db")
        self.assertEqual(self.env["INKMYCV_REVIEW_URL"], "http://127.0.0.1:8000")
        token = self.env["INKMYCV_REVIEW_TOKEN"]
        self.assertGreaterEqual(len(token), 32)
        self.assertEqual(token, child["INKMYCV_REVIEW_TOKEN"])
        self.ready.assert_called_once_with(self.spawn.return_value, token)

    def test_unhealthy_service_does_not_block_editor(self):
        self.ready.side_effect = RuntimeError()
        start_review(self.env)
        self.spawn.return_value.terminate.assert_called_once()
        self.assertNotIn("INKMYCV_REVIEW_URL", self.env)
        self.assertNotIn("INKMYCV_REVIEW_TOKEN", self.env)

    def test_external_service_configuration_is_preserved(self):
        self.env["INKMYCV_REVIEW_URL"] = "https://review.internal"
        start_review(self.env)
        self.spawn.assert_not_called()
        self.assertNotIn("GROQ_API_KEY", self.env)
        self.assertEqual(self.env["INKMYCV_REVIEW_URL"], "https://review.internal")
        self.assertEqual(self.env["INKMYCV_REVIEW_TOKEN"], "stale")
