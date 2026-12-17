#!/bin/bash
set -eu
root="$PWD/work/mutter-test"
export OPAQUE_TEST_ROOT="$root"
export LD_LIBRARY_PATH="$root/prod-main-only"
export GSETTINGS_BACKEND=memory
export GIO_USE_VFS=local
dbus-run-session -- bash -c '
  set -eu
  /usr/bin/gnome-shell --headless --wayland --virtual-monitor=1280x720 \
    --wayland-display=gnome-opaque-x11test --mode=ubuntu \
    > "$OPAQUE_TEST_ROOT/x11-shell.log" 2>&1 &
  shell_pid=$!
  trap "kill $shell_pid 2>/dev/null || true" EXIT
  sleep 5
  display=$(grep -oE "Using public X11 display :[0-9]+" "$OPAQUE_TEST_ROOT/x11-shell.log" | tail -1 | awk "{print \$5}")
  auth=$(ls -t "/run/user/$(id -u)"/.mutter-Xwaylandauth.* | head -1)
  DISPLAY="$display" XAUTHORITY="$auth" timeout 5s xmessage "X11 frame test" &
  window_pid=$!
  sleep 2
  xwayland_pid=$(pgrep -P "$shell_pid" -x Xwayland | head -1)
  echo "XWAYLAND_PID=$xwayland_pid"
  if pgrep -P "$shell_pid" -f mutter-x11-frames >/dev/null; then
    echo "X11_FRAMES_STARTED"
  else
    echo "X11_FRAMES_MISSING"
    exit 1
  fi
  wait "$window_pid" || test "$?" = 124
'
