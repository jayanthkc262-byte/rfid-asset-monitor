"""Shared USB / HTTP schema. Do not accept raw tag UIDs or extra fields."""

from datetime import datetime, timezone
import json
import re

FIELDS = set("v device event_id type alias clock at valid c rh".split())


def unique(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError("Duplicate field")
    return dict(pairs)


def parse(data, now):
    if not 0 < len(data) <= 1024:
        raise ValueError("Packet length")
    try:
        p = json.loads(data, object_pairs_hook=unique)
    except (ValueError, RecursionError):
        raise ValueError("Malformed JSON") from None
    if type(p) is not dict or set(p) != FIELDS:
        raise ValueError("Wrong packet shape")
    if type(p["v"]) is not int or p["v"] != 1:
        raise ValueError("Unsupported version")
    if (
        p["device"] != "ESP32-R01"
        or not isinstance(p["event_id"], str)
        or not re.fullmatch(r"[a-fA-F0-9]{8}-[1-9][0-9]{0,9}", p["event_id"])
    ):
        raise ValueError("Unknown reader or invalid event ID")
    if p["type"] == "scan":
        if type(p["alias"]) is not str or not re.fullmatch(
            r"TAG-[A-F0-9]{16}", p["alias"]
        ):
            raise ValueError("Expected an opaque tag alias")
    elif p["type"] != "heartbeat" or p["alias"] != "":
        raise ValueError("Invalid event")
    if p["clock"] == "RTC":
        if type(p["at"]) is not str or not re.fullmatch(
            r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", p["at"]
        ):
            raise ValueError("Expected UTC time")
        try:
            ts = datetime.fromisoformat(p["at"]).timestamp()
        except (ValueError, OverflowError, OSError):
            raise ValueError("Invalid calendar time") from None
        if abs(now - ts) > 120:
            raise ValueError("Clock skew")
    elif p["clock"] != "gateway" or p["at"] is not None:
        raise ValueError("Unknown clock or non-null fallback")
    if p["valid"] is True:
        for key, low, high in (("c", -40, 80), ("rh", 0, 100)):
            if type(p[key]) not in (int, float) or not low <= p[key] <= high:
                raise ValueError("Invalid ambient readings")
    elif p["valid"] is not False or p["c"] is not None or p["rh"] is not None:
        raise ValueError("Invalid flag or missing readings")
    return p
