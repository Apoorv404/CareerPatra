"""Start the local builder and the private Groq review service together."""

import getpass
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys

from dotenv import dotenv_values

from .service import SERVICE_URL, wait_for_service


ENV_FILE = Path(__file__).resolve().with_name(".env")


def service_console():
    if os.name != "nt":
        return {}
    # Uvicorn reloads on Windows by sending Ctrl+C to its console. Keep the
    # launcher, Vite and Express outside that console.
    startup = subprocess.STARTUPINFO()
    startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
    startup.wShowWindow = subprocess.SW_HIDE
    return {"creationflags": subprocess.CREATE_NEW_CONSOLE, "startupinfo": startup}


def main():
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise SystemExit("Install Node.js and npm before starting InkMyCV.")
    print("Check your organization at https://console.groq.com/settings/billing")
    print("Only use a Groq Free organization. Paid keys can incur charges.")
    if input("Type FREE to confirm that you checked the plan: ").strip() != "FREE":
        raise SystemExit("Review disabled. Run npm run dev to use the editor alone.")
    # Read only the review key. Never load the file into npm's environment.
    settings = dotenv_values(ENV_FILE, encoding="utf-8-sig", interpolate=False)
    key = (settings.get("GROQ_API_KEY") or "").strip()
    if not key:
        key = getpass.getpass("Groq API key (hidden): ").strip()
    if not key.startswith("gsk_") or not key.isascii() or any(c.isspace() for c in key):
        raise SystemExit("Expected a Groq API key from https://console.groq.com/keys")

    root = Path(__file__).resolve().parent.parent
    shared = dict(os.environ, INKMYCV_REVIEW_TOKEN=secrets.token_hex(32))
    for name in ("GROQ_API_KEY", "OPENAI_API_KEY", "INKMYCV_GROQ_FREE_CONFIRMED"):
        shared.pop(name, None)
    service = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "review.app:app", "--host", "127.0.0.1", "--port", "8000",
         "--reload", "--reload-dir", "review", "--reload-delay", "1"],
        cwd=root, env=dict(shared, GROQ_API_KEY=key, INKMYCV_GROQ_FREE_CONFIRMED="1"),
        **service_console(),
    )
    try:
        try:
            wait_for_service(service, shared["INKMYCV_REVIEW_TOKEN"])
        except RuntimeError as exc:
            raise SystemExit(str(exc)) from None
        result = subprocess.run(
            [npm, "run", "dev"], cwd=root,
            env=dict(shared, INKMYCV_REVIEW_URL=SERVICE_URL),
        )
        return result.returncode
    finally:
        if service.poll() is None:
            if os.name == "nt":
                # Stop the venv launcher, reloader and its current worker together.
                subprocess.run(["taskkill.exe", "/PID", str(service.pid), "/T", "/F"],
                               stdout=subprocess.DEVNULL)
            else:
                service.terminate()
        service.wait()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        pass
