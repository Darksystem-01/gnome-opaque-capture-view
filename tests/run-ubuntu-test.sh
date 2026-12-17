#!/bin/bash
set -eu
root="$PWD/work/mutter-test"
export MUTTER_TEST_OPAQUE_CAPTURE=1
export MUTTER_OPACITY_TEST_DIR="$root"
export GSETTINGS_SCHEMA_DIR="$root/build-ubuntu3/data"
"$root/build-ubuntu3/src/mutter" --headless --wayland --wayland-display=mutter-opacity-test --virtual-monitor=1280x720 --mutter-plugin="$root/build-ubuntu3/src/compositor/plugins/libdefault.so" &
compositor_pid=$!
trap 'kill "$compositor_pid" 2>/dev/null || true' EXIT
sleep 2
WAYLAND_DISPLAY=mutter-opacity-test GDK_BACKEND=wayland timeout 12s /usr/bin/python3 "$root/window.py" &
window_pid=$!
sleep 2
WAYLAND_DISPLAY=mutter-opacity-test /usr/bin/python3 "$root/stream-test.py" || true
wait "$window_pid" || test "$?" = 124
