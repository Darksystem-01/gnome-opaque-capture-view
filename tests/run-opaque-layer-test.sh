#!/bin/bash
set -eu
root="$PWD/work/mutter-test"
export PROBE_ROOT="$root"
export XDG_DATA_HOME="$root/clickthrough-data"
export XDG_CONFIG_HOME="$root/clickthrough-capture-config"
export GIO_USE_VFS=local
export LD_LIBRARY_PATH="$root/build-ubuntu3/src"
export MUTTER_TEST_OPAQUE_CAPTURE=1
export FRAME_PATTERN="$root/opaque-frames/frame-%04d.png"
mkdir -p "$root/opaque-frames"
mkdir -p "$XDG_CONFIG_HOME/dconf"
dbus-run-session -- bash -c '
  set -eu
  gsettings set org.gnome.shell enabled-extensions "[\"transparent-window@pbxqdown.github.com\"]"
  gsettings set org.gnome.shell disable-user-extensions false
  /usr/bin/gnome-shell --headless --wayland --virtual-monitor=1280x720 \
    --wayland-display=gnome-opaque-clickthrough --mode=ubuntu \
    > "$PROBE_ROOT/opaque-clickthrough-shell.log" 2>&1 &
  shell_pid=$!
  trap "kill $shell_pid 2>/dev/null || true" EXIT
  sleep 5
  WAYLAND_DISPLAY=gnome-opaque-clickthrough GDK_BACKEND=wayland \
    /usr/bin/python3 "$PROBE_ROOT/opaque-clickthrough-fixture.py" \
    > "$PROBE_ROOT/opaque-clickthrough-client.log" 2>&1 &
  client_pid=$!
  /usr/bin/python3 "$PROBE_ROOT/remote-key-test.py" \
    > "$PROBE_ROOT/remote-key-test.log" 2>&1 &
  key_pid=$!
  trap "kill $key_pid $client_pid $shell_pid 2>/dev/null || true" EXIT
  sleep 4
  /usr/bin/python3 "$PROBE_ROOT/stream-frames.py"
  sleep 3
  grep "CLICKTEST" "$PROBE_ROOT/opaque-clickthrough-shell.log" || true
  grep "BRAVE" "$PROBE_ROOT/opaque-clickthrough-client.log" || true
  cat "$PROBE_ROOT/remote-key-test.log"
'
