#!/bin/bash
set -eu
root="$PWD/work/mutter-test"
export XDG_CONFIG_HOME="$root/isolated-profile"
export XDG_DATA_HOME="$root/test-data"
export LD_LIBRARY_PATH="$root/prod-main-only"
export MUTTER_TEST_OPAQUE_CAPTURE=1
export GIO_USE_VFS=local
export STREAM_OUTPUT="$root/gnome-stream.png"
mkdir -p "$XDG_CONFIG_HOME/dconf"
dbus-run-session -- bash -c '
  set -eu
  gsettings set org.gnome.shell enabled-extensions "[\"opaque-capture-test@local\"]"
  gsettings set org.gnome.shell disable-user-extensions false
  /usr/bin/gnome-shell --headless --wayland --virtual-monitor=1280x720 \
    --wayland-display=gnome-opaque-capture --mode=ubuntu &
  shell_pid=$!
  trap "kill $shell_pid 2>/dev/null || true" EXIT
  sleep 5
  gnome-extensions info opaque-capture-test@local | grep -E "State:|Enabled:"
  WAYLAND_DISPLAY=gnome-opaque-capture GDK_BACKEND=wayland \
    timeout 12s /usr/bin/python3 work/mutter-test/window.py &
  window_pid=$!
  sleep 3
  /usr/bin/python3 work/mutter-test/stream-test.py
  wait "$window_pid" || test "$?" = 124
'
