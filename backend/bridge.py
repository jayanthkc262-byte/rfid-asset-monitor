"""One-way USB transport. Never print raw input, tokens or request URLs."""

import os
import time
import sys
from threading import Thread
from queue import Queue, Full
import serial
import requests
from .protocol import parse

API = "http://127.0.0.1:8765/api/v1/events"
BLYNK = "https://blynk.cloud/external/api/batch/update"


def forward(packet, key, session, sleep=time.sleep):
    for delay in (1, 2, 4, 0):
        try:
            r = session.post(
                API,
                json=packet,
                headers={"Authorization": "Bearer " + key},
                timeout=2,
                allow_redirects=False,
            )
            if r.status_code in (201, 409):
                return r.status_code
            if r.status_code < 500 and r.status_code != 429:
                return r.status_code
        except requests.RequestException:
            pass
        if delay:
            sleep(delay)
    return 503


def mirror(p, token, session):
    if not token or not p["valid"] or p["type"] != "heartbeat":
        return
    try:
        r = session.get(
            BLYNK,
            params={"token": token, "V0": p["c"], "V1": p["rh"]},
            timeout=3,
            allow_redirects=False,
        )
        if r.status_code != 200:
            print("Blynk update declined", r.status_code)
    except requests.RequestException:
        print("Blynk offline")


def worker(q, key, token):
    with requests.Session() as session:
        session.trust_env = False
        while True:
            received, p = q.get()
            if time.monotonic() - received > 15:
                print("Expired queued packet")
                continue
            code = forward(p, key, session)
            if code == 201:
                mirror(p, token, session)
            elif code != 409:
                print("Ingestion failed", code)


def run(port):
    key = os.environ["RFID_DEVICE_KEY"]
    q = Queue(maxsize=128)
    Thread(target=worker, args=(q, key, os.getenv("BLYNK_TOKEN")), daemon=True).start()
    backoff = 1
    while True:
        try:
            with serial.Serial(port, 115200, timeout=1) as wire:
                backoff = 1
                while True:
                    line = wire.read_until(size=1025)
                    if not line:
                        continue
                    try:
                        if not line.endswith(b"\n"):
                            raise ValueError()
                        p = parse(line, time.time())
                        q.put_nowait((time.monotonic(), p))
                    except ValueError:
                        print("Rejected packet. Check firmware or RTC.")
                    except Full:
                        print("Gateway queue full. Packet dropped.")
        except serial.SerialException:
            print("USB disconnected. Retrying.")
            time.sleep(backoff)
            backoff = min(30, 2 * backoff)


if __name__ == "__main__":
    run(sys.argv[1])
