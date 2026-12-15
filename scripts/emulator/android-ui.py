#!/usr/bin/env python3
"""Drives the app on the running Android emulator through adb.

Usage:
  android-ui.py tap <testID>          Tap the control with this testID (waits up to 10 s for it).
  android-ui.py tap-text <text> [n]   Tap the first n controls (default 1) showing this text
                                      or whose accessibility label contains it.
  android-ui.py type <text>           Type into the focused field.
  android-ui.py texts                 Print the text visible on screen.
  android-ui.py ids                   Print the testIDs on screen.
  android-ui.py screenshot <file>     Save a PNG screenshot.

A React Native testID shows up in the Android view tree as the resource-id.
There is no equivalent for the iOS simulator: it cannot be tapped from the command line.

Set ADB to the adb binary if it is not on PATH or under $ANDROID_HOME/platform-tools.
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
import time

WAIT_SECONDS = 10
SETTLE_SECONDS = 1.5


def find_adb() -> str:
    explicit = os.environ.get("ADB")
    if explicit:
        return explicit
    on_path = shutil.which("adb")
    if on_path:
        return on_path
    home = os.environ.get("ANDROID_HOME")
    if home:
        candidate = os.path.join(home, "platform-tools", "adb")
        if os.access(candidate, os.X_OK):
            return candidate
    raise SystemExit("adb not found; set ADB or ANDROID_HOME.")


ADB = find_adb()


def adb(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run([ADB, *args], capture_output=True)


def dump_nodes() -> list[dict[str, str]]:
    """Returns the attributes of every view on screen."""
    for _ in range(5):
        xml = adb("exec-out", "uiautomator", "dump", "/dev/tty").stdout.decode("utf-8", "replace")
        if "<hierarchy" in xml:
            return [
                dict(re.findall(r'([\w-]+)="([^"]*)"', match.group(0)))
                for match in re.finditer(r"<node [^>]*>", xml)
            ]
        time.sleep(1)
    raise SystemExit("Could not read the screen. Is the emulator running?")


def tap_node(node: dict[str, str]) -> None:
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node["bounds"]))
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))


def tap(test_id: str) -> None:
    deadline = time.time() + WAIT_SECONDS
    while True:
        for node in dump_nodes():
            if node.get("resource-id") == test_id:
                tap_node(node)
                time.sleep(SETTLE_SECONDS)
                print(f"tapped {test_id}")
                return
        if time.time() > deadline:
            raise SystemExit(f"NOT FOUND: {test_id}")
        time.sleep(1)


def tap_text(text: str, limit: int) -> None:
    hits = [
        node
        for node in dump_nodes()
        if text == node.get("text", "") or text in node.get("content-desc", "")
    ]
    if not hits:
        raise SystemExit(f"NOT FOUND: {text}")
    for node in hits[:limit]:
        tap_node(node)
        time.sleep(1)
    time.sleep(SETTLE_SECONDS)
    print(f"tapped {min(limit, len(hits))} x {text}")


def type_text(text: str) -> None:
    # "input text" takes %s for a space and needs shell metacharacters escaped.
    escaped = re.sub(r"([\\'\"`$&|;<>()*?!#~\[\]{}])", r"\\\1", text).replace(" ", "%s")
    adb("shell", "input", "text", escaped)
    time.sleep(0.5)
    print(f"typed {text}")


def unique(values: list[str]) -> list[str]:
    seen: list[str] = []
    for value in values:
        if value and value not in seen:
            seen.append(value)
    return seen


def main(argv: list[str]) -> None:
    if not argv:
        raise SystemExit(__doc__)
    command, args = argv[0], argv[1:]
    if command == "tap" and len(args) == 1:
        tap(args[0])
    elif command == "tap-text" and len(args) in (1, 2):
        tap_text(args[0], int(args[1]) if len(args) == 2 else 1)
    elif command == "type" and len(args) == 1:
        type_text(args[0])
    elif command == "texts" and not args:
        print(" | ".join(unique([node.get("text", "") for node in dump_nodes()])))
    elif command == "ids" and not args:
        print("\n".join(unique([node.get("resource-id", "") for node in dump_nodes()])))
    elif command == "screenshot" and len(args) == 1:
        png = adb("exec-out", "screencap", "-p").stdout
        if not png.startswith(b"\x89PNG"):
            raise SystemExit("Could not take a screenshot. Is the emulator running?")
        with open(args[0], "wb") as file:
            file.write(png)
        print(f"saved {args[0]}")
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
