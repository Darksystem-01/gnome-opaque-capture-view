#!/bin/bash
set -eu
root="$PWD/work/mutter-test"
export PROBE_ROOT="$root"
export XDG_DATA_HOME="$root/clickthrough-data"
export XDG_CONFIG_HOME="$root/clickthrough-capture-config"
export GIO_USE_VFS=local
export LD_LIBRARY_PATH=/home/user/.local/opt/opaque-mutter/lib
export MUTTER_TEST_OPAQUE_CAPTURE=1
export STREAM_OUTPUT="$root/clickthrough-capture.png"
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
  trap "kill $client_pid $shell_pid 2>/dev/null || true" EXIT
  sleep 13
  gdbus call --session --dest org.gnome.Shell.Screenshot \
    --object-path /org/gnome/Shell/Screenshot \
    --method org.gnome.Shell.Screenshot.Screenshot false false \
    "$PROBE_ROOT/clickthrough-local-view.png" || true
  /usr/bin/python3 "$PROBE_ROOT/stream-test.py"
  sleep 3
  grep "CLICKTEST" "$PROBE_ROOT/opaque-clickthrough-shell.log" || true
  grep "BRAVE" "$PROBE_ROOT/opaque-clickthrough-client.log" || true
'
