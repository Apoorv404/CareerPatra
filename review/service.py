"""Private review service readiness check shared by the local and Docker launchers."""

import time

import httpx

SERVICE_URL = "http://127.0.0.1:8000"


def wait_for_service(service, token):
    # Older services may recommend a field without checked evidence or job titles.
    deadline = time.monotonic() + 20
    with httpx.Client(timeout=1, trust_env=False) as client:
        while time.monotonic() < deadline and service.poll() is None:
            try:
                response = client.get(SERVICE_URL + "/ready", headers={"Authorization": "Bearer " + token})
            except httpx.RequestError:
                time.sleep(0.2)
                continue
            if response.status_code == 200 and response.json() == {"schema": "sections-v4"}:
                return
            break
    raise RuntimeError("Could not start the current review service. Stop any old server on port 8000 and restart.")
