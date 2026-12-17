#!/bin/bash
set -eu
root="$PWD/work/mutter-test"
export PROBE_ROOT="$root"
export XDG_DATA_HOME="$root/clickthrough-data"
export XDG_CONFIG_HOME="$root/clickthrough-wayland-config"
export GIO_USE_VFS=local
mkdir -p "$XDG_CONFIG_HOME/dconf"
dbus-run-session -- bash -c '
  set -eu
  gsettings set org.gnome.shell enabled-extensions "[\"transparent-window@pbxqdown.github.com\"]"
  gsettings set org.gnome.shell disable-user-extensions false
  /usr/bin/gnome-shell --headless --wayland --virtual-monitor=1280x720 \
    --wayland-display=gnome-clickthrough-wayland --mode=ubuntu \
    > "$PROBE_ROOT/clickthrough-wayland-shell.log" 2>&1 &
  shell_pid=$!
  trap "kill $shell_pid 2>/dev/null || true" EXIT
  sleep 5
  WAYLAND_DISPLAY=gnome-clickthrough-wayland GDK_BACKEND=wayland \
    /usr/bin/python3 "$PROBE_ROOT/clickthrough-wayland-windows.py" \
    > "$PROBE_ROOT/clickthrough-wayland-client.log" 2>&1 &
  client_pid=$!
  trap "kill $client_pid $shell_pid 2>/dev/null || true" EXIT
  sleep 24
  grep "CLICKTEST" "$PROBE_ROOT/clickthrough-wayland-shell.log" || true
'
