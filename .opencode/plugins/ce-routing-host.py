#!/usr/bin/env python3
"""Package-private native OpenCode bridge to canonical routing semantics."""

import argparse
import base64
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import sys


ROOT = Path(__file__).resolve().parents[2]
RESOLVER = ROOT / "scripts" / "routing" / "config-resolver.py"


def load_resolver():
    """Load the package-owned canonical resolver; missing assets fail at invocation."""
    spec = importlib.util.spec_from_file_location("ce_routing_canonical", RESOLVER)
    if spec is None or spec.loader is None:
        raise RuntimeError("canonical routing resolver is unavailable")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def delivered_intent(request, resolver, schema, roles):
    """Validate bounded control frames projected from native retained direct facts.

    The caller is the private v2 adapter. Inputs contain only leading carrier lines
    and authenticated message/session IDs
    (plus optional command name), never attachments, metadata or product text.
    Return canonical semantic signatures, intent and authorized strip offsets;
    the adapter retains originals and merges signatures across bounded partitions.
    Invalid carriers produce no span or authority. Equal semantics agree; unequal
    valid carriers make the whole generation ambiguous. Public routing is unchanged.
    Session mismatch raises RoutingError; this private action performs no mutation.
    request, schema and roles are dictionaries; resolver is the canonical module.
    Returns a JSON-compatible dictionary with intent, signatures and consumed spans.
    """
    session_id = request.get("session_id")
    intents, consumed = [], []
    for frame in request["frames"]:
        if frame.get("sessionID") != session_id:
            raise resolver.RoutingError("CONTEXT_STALE", "native direct input session mismatch", exit_code=4)
        text = frame.get("carrier")
        if not isinstance(text, str):
            continue
        match = re.fullmatch(r"\[\[ce-routing-intent/v1 ([A-Za-z0-9_-]+)\]\](?:\r?\n)?", text)
        if match is None:
            continue
        try:
            encoded = match[1]
            value = json.loads(base64.b64decode(encoded + "=" * (-len(encoded) % 4), altchars=b"-_", validate=True).decode("utf-8"))
            target = "role" if isinstance(value, dict) and "role" in value else "class"
            if not isinstance(value, dict) or set(value) != {target, "binding"}:
                continue
            binding = value["binding"]
            if isinstance(binding, dict) and isinstance(binding.get("candidates"), list):
                candidates = binding["candidates"]
                if "ce-default" in candidates[:-1]:
                    continue
            intent = resolver.validate_private_opencode_intent({
                **value, "source": "opencode-direct-input", "provenance": {
                    "protocol": "ce-routing-intent/v1", "session_id": session_id,
                    "message_id": frame["messageID"],
                    "carrier_digest": hashlib.sha256(encoded.encode("ascii")).hexdigest(),
                },
            }, session_id, schema, roles)
        except (ValueError, UnicodeError, KeyError, resolver.RoutingError):
            continue
        intents.append(intent)
        consumed.append({"messageID": frame["messageID"], "offset": match.end()})
    signatures = {resolver.canonical_json({key: value for key, value in intent.items()
                                           if key not in ("provenance", "source")}) for intent in intents}
    ambiguous = len(signatures) > 1
    return {"ok": True, "intent": intents[0] if intents and not ambiguous else None,
            "ambiguous": ambiguous, "consumed": consumed, "signatures": sorted(signatures)}


def main():
    """Read one bounded private host request from stdin/file and emit canonical JSON.

    V1 host operations retain their exact canonical behavior. The v2-only delivery
    action validates carrier grammar through canonical catalog/settings semantics;
    errors are payload-free and no execution or filesystem cleanup is performed.
    """
    parser = argparse.ArgumentParser(add_help=True)
    parser.add_argument("--request-file")
    args = parser.parse_args()
    resolver = load_resolver()
    exit_code = 0
    try:
        resolver.require_runtime()
        schema = resolver.load_json_asset("settings-schema.json", "ce-routing-schema.json")
        roles = resolver.validate_role_catalog(
            resolver.load_json_asset("dispatch-roles.json", "dispatch-roles.json")
        )
        request = resolver.parse_request(schema["limits"]["request_bytes"], args.request_file)
        if request.get("op") != "opencode_host":
            raise resolver.RoutingError(
                "REQUEST_INVALID",
                "native OpenCode wrapper accepts only host operations",
                exit_code=2,
            )
        if request.get("action") == "v2_delivery_intent":
            response = delivered_intent(request, resolver, schema, roles)
        else:
            response, exit_code = resolver.opencode_host_op(request, schema, roles)
    except resolver.RoutingError as exc:
        response = exc.response()
        exit_code = exc.exit_code
    except BaseException:
        response = {
            "ok": False,
            "protocol": resolver.PROTOCOL,
            "error": {"code": "INTERNAL", "message": "unexpected native OpenCode routing failure"},
        }
        exit_code = 70
    sys.stdout.write(resolver.canonical_json(response) + "\n")
    return exit_code


if __name__ == "__main__":
    os.umask(0o077)
    raise SystemExit(main())
