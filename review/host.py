"""Docker entry point. Tini forwards shutdown to both processes and reaps children."""

import os
import secrets
import subprocess
import sys

from .service import SERVICE_URL, wait_for_service


def start_review(web):
    key = web.pop("GROQ_API_KEY", "").strip()
    confirmed = web.pop("INKMYCV_GROQ_FREE_CONFIRMED", "") == "1"
    if web.get("INKMYCV_REVIEW_URL"):
        # Preserve the existing separately hosted HTTPS service configuration.
        return
    web.pop("INKMYCV_REVIEW_TOKEN", None)
    if not confirmed or not key.startswith("gsk_") or not key.isascii() or any(c.isspace() for c in key):
        print("Bundled AI review disabled. Check Free confirmation and key configuration.", flush=True)
        return

    token = secrets.token_hex(32)
    # Do not forward database credentials, Render variables or unrelated secrets to FastAPI.
    env = {name: web[name] for name in ("PATH", "SYSTEMROOT", "TEMP", "TMP") if name in web}
    env.update(GROQ_API_KEY=key, INKMYCV_REVIEW_TOKEN=token, INKMYCV_GROQ_FREE_CONFIRMED="1")
    service = None
    try:
        service = subprocess.Popen(
            [sys.executable, "-B", "-m", "uvicorn", "review.app:app", "--host", "127.0.0.1",
             "--port", "8000", "--no-access-log", "--no-proxy-headers"],
            env=env,
        )
        wait_for_service(service, token)
    except (OSError, RuntimeError, ValueError):
        if service and service.poll() is None:
            service.terminate()
        print("Private AI review failed readiness. Starting the editor without review.", flush=True)
        return
    web.update(INKMYCV_REVIEW_URL=SERVICE_URL, INKMYCV_REVIEW_TOKEN=token)
    print("Private AI review ready on loopback.", flush=True)


if __name__ == "__main__":
    web = dict(os.environ)
    start_review(web)
    os.execvpe("node", ["node", "server/src/start.js"], web)
