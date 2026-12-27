"""Synthetic integration fixtures. No requests leave this process."""

from datetime import datetime, timezone
import json
from pathlib import Path
import secrets
import time
from unittest.mock import Mock

import pytest
import requests
from backend.server import create_app
from backend.bridge import forward, mirror
from backend.protocol import parse

API = "/api/v1/events"
DEVICE = secrets.token_hex(24)
VIEWER = secrets.token_hex(24)
WRITE = {"Authorization": "Bearer " + DEVICE}
READ = {"Authorization": "Bearer " + VIEWER}
P = json.loads(Path("sample_data/heartbeat.json").read_text())
TAG = dict(P, type="scan", alias="TAG-0000000000000ABC")


@pytest.fixture
def client(tmp_path):
    return create_app(tmp_path / "test.sqlite", DEVICE, VIEWER).test_client()


def push(client, p=P):
    return client.post(API, json=p, headers=WRITE)


def test_fail_closed(tmp_path):
    with pytest.raises(ValueError):
        create_app(tmp_path / "bad", DEVICE, DEVICE)


def test_static(client):
    assert b"RFID Asset Monitor" in client.get("/").data
    assert client.get("/backend/server.py").status_code == 404


def test_auth(client):
    assert client.get(API).status_code == 401
    assert client.get(API, headers=WRITE).status_code == 401
    assert client.post(API, headers=READ, json=P).status_code == 401


def test_persistence(client, tmp_path):
    assert push(client, TAG).status_code == 201
    other = create_app(tmp_path / "test.sqlite", DEVICE, VIEWER).test_client()
    event = other.get(API, headers=READ).json["events"][0]
    assert (
        event["alias"] == TAG["alias"] and event["received"] > 0 and event["seq"] == 1
    )
    assert other.get(API + "?after=1", headers=READ).json["events"] == []


def test_replay_and_cooldown(client):
    assert push(client, TAG).status_code == 201
    assert push(client, TAG).status_code == 409
    assert push(client, dict(TAG, event_id="abcdef01-2")).status_code == 409


@pytest.mark.parametrize(
    "patch",
    [
        {"v": True},
        {"v": 2},
        {"device": "unregistered"},
        {"event_id": "bad"},
        {"type": "delete"},
        {"uid": "raw"},
        {"alias": "bad"},
        {"valid": 0},
        {"valid": False},
        {"rh": 101},
        {"c": -41},
        {"c": float("inf")},
        {"rh": None},
        {"rh": True},
        {"clock": "bad"},
        {"at": "1970-01-01"},
        {"clock": "RTC", "at": "2026-02-30T01:00:00Z"},
        {"clock": "RTC", "at": "2001-01-01T00:00:00Z"},
    ],
)
def test_invalid(client, patch):
    assert push(client, {**P, **patch}).status_code == 400


def test_rtc(client):
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    assert push(client, dict(P, clock="RTC", at=stamp)).status_code == 201


def test_fallback(client):
    assert push(client, dict(P, valid=False, c=None, rh=None)).status_code == 201


def test_wrong_content(client):
    assert client.post(API, data="x", headers=WRITE).status_code == 415
    assert (
        client.post(
            API, data="x" * 1100, headers=WRITE, content_type="application/json"
        ).status_code
        == 413
    )
    assert client.get(API + "?after=-1", headers=READ).status_code == 400


@pytest.mark.parametrize("raw", [b"{}", b"[]", b'{"v":1,"v":1}', b"not json", b"\xff"])
def test_invalid_serial(raw):
    with pytest.raises(ValueError):
        parse(raw, time.time())


def test_rate_limit(client):
    for n in range(120):
        assert push(client, dict(P, v=3)).status_code == 400
    assert push(client).status_code == 429


def test_bridge_retries():
    session = Mock()
    session.post.side_effect = [
        requests.Timeout(),
        Mock(status_code=503),
        Mock(status_code=201),
    ]
    delays = []
    assert forward(P, DEVICE, session, delays.append) == 201
    assert delays == [1, 2]


def test_blynk_opt_in():
    session = Mock()
    mirror(P, None, session)
    mirror(TAG, DEVICE, session)
    assert not session.get.called
    session.get.return_value.status_code = 200
    mirror(P, DEVICE, session)
    assert session.get.call_args.kwargs["params"] == dict(
        token=DEVICE, V0=24.5, V1=53.2
    )
