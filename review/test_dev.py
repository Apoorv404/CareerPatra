import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from review import dev


class LauncherTests(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / ".env"
        self.enterContext(patch.object(dev, "ENV_FILE", self.path))
        self.enterContext(patch.dict(os.environ, {"GROQ_API_KEY": "gsk_inherited"}))
        self.enterContext(patch("builtins.print"))
        self.confirm = self.enterContext(patch("builtins.input", return_value="FREE"))
        self.prompt = self.enterContext(patch("getpass.getpass", return_value="gsk_temporary"))
        self.enterContext(patch("shutil.which", return_value="npm"))
        self.service = self.enterContext(patch("subprocess.Popen"))
        self.builder = self.enterContext(patch("subprocess.run"))
        self.service.return_value.poll.return_value = None
        self.service.return_value.pid = 1234
        self.ready = self.enterContext(patch("httpx.Client.get")).return_value
        self.ready.status_code = 200
        self.ready.json.return_value = {"schema": "sections-v4"}

    def test_stale_review_server_blocks_mismatched_startup(self):
        self.ready.json.return_value = {"schema": "sections-v3"}
        with self.assertRaisesRegex(SystemExit, "port 8000"):
            dev.main()
        if os.name == "nt":
            self.assertEqual(self.builder.call_args.args[0], ["taskkill.exe", "/PID", "1234", "/T", "/F"])
        else:
            self.builder.assert_not_called()
            self.service.return_value.terminate.assert_called_once()

    def test_saved_key_is_only_passed_to_review_service(self):
        self.path.write_text('GROQ_API_KEY="gsk_saved"\nVITE_TEST_SECRET=private\n', encoding="utf-8-sig")
        dev.main()
        self.prompt.assert_not_called()
        self.assertIn("--reload", self.service.call_args.args[0])
        self.assertEqual(self.service.call_args.kwargs["env"]["GROQ_API_KEY"], "gsk_saved")
        if os.name == "nt":
            self.assertEqual(self.service.call_args.kwargs["creationflags"], dev.subprocess.CREATE_NEW_CONSOLE)
        builder_env = self.builder.call_args_list[0].kwargs["env"]
        self.assertNotIn("GROQ_API_KEY", builder_env)
        self.assertNotIn("VITE_TEST_SECRET", builder_env)

    def test_missing_or_blank_key_prompts_without_saving(self):
        dev.main()
        self.assertFalse(self.path.exists())
        self.path.write_text("GROQ_API_KEY=", encoding="utf-8")
        dev.main()
        self.assertEqual(self.prompt.call_count, 2)
        self.assertEqual(self.path.read_text(encoding="utf-8"), "GROQ_API_KEY=")

    def test_saved_key_does_not_bypass_free_plan_confirmation(self):
        self.path.write_text("GROQ_API_KEY=gsk_saved", encoding="utf-8")
        self.confirm.return_value = ""
        with self.assertRaises(SystemExit):
            dev.main()
        self.service.assert_not_called()
        self.builder.assert_not_called()
