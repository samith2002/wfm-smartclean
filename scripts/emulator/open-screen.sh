#!/usr/bin/env bash
# Opens an in-app screen in Expo Go on the running Android emulator and the booted iOS simulator.
# The Expo dev server (npm run mobile) must already be running.
#
# Usage:   scripts/emulator/open-screen.sh <in-app path> [android|ios|both]
# Example: scripts/emulator/open-screen.sh /properties
#          scripts/emulator/open-screen.sh /drafts android
#
# Environment:
#   EXPO_HOST  Address of the machine running the dev server. Default: this machine's LAN address.
#   EXPO_PORT  Dev server port. Default: 8081.
#   ADB        Path to adb. Default: adb on PATH, then $ANDROID_HOME/platform-tools/adb.
set -euo pipefail

path="${1:?Usage: open-screen.sh <in-app path> [android|ios|both]}"
target="${2:-both}"
[[ "$path" == /* ]] || path="/$path"

host="${EXPO_HOST:-}"
if [[ -z "$host" ]]; then
  iface="$(route -n get default 2>/dev/null | awk '/interface:/ {print $2}')"
  host="$(ipconfig getifaddr "${iface:-en0}" 2>/dev/null || true)"
fi
[[ -n "$host" ]] || { echo "Could not find this machine's LAN address; set EXPO_HOST." >&2; exit 1; }
port="${EXPO_PORT:-8081}"

# The flags hide Expo Go's floating developer button and first-run prompts.
flags='__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1'
sep='?'
[[ "$path" == *\?* ]] && sep='&'
url="exp://$host:$port/--$path$sep$flags"

find_adb() {
  if [[ -n "${ADB:-}" ]]; then echo "$ADB"; return; fi
  if command -v adb >/dev/null 2>&1; then command -v adb; return; fi
  if [[ -n "${ANDROID_HOME:-}" && -x "$ANDROID_HOME/platform-tools/adb" ]]; then
    echo "$ANDROID_HOME/platform-tools/adb"; return
  fi
  echo "adb not found; set ADB or ANDROID_HOME." >&2
  return 1
}

open_android() {
  local adb
  adb="$(find_adb)"
  # Expo Go sometimes ignores the first link after a cold start, so retry until it is in front.
  for _ in 1 2 3; do
    "$adb" shell "am start -W -a android.intent.action.VIEW -d '${url//&/\\&}' host.exp.exponent" >/dev/null 2>&1 || true
    sleep 2
    if "$adb" shell dumpsys activity activities 2>/dev/null | grep -q "ResumedActivity.*host.exp.exponent"; then
      echo "android: opened $path"
      return 0
    fi
  done
  echo "android: Expo Go did not come to the front" >&2
  return 1
}

open_ios() {
  xcrun simctl openurl booted "$url"
  echo "ios: opened $path"
}

case "$target" in
  android) open_android ;;
  ios) open_ios ;;
  both) status=0; open_android || status=1; open_ios || status=1; exit "$status" ;;
  *) echo "Unknown target '$target' (use android, ios or both)." >&2; exit 2 ;;
esac
