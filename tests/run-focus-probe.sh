#!/bin/bash
set -eu
root="$PWD/work/mutter-test"
export PROBE_ROOT="$root"
export GSETTINGS_BACKEND=memory
export GIO_USE_VFS=local
export LD_LIBRARY_PATH="$root/x11-tools/usr/lib/x86_64-linux-gnu"
python3 -m http.server 8866 --bind 127.0.0.1 --directory "$root/focus-probe" > "$root/focus-probe-http.log" 2>&1 &
http_pid=$!
trap 'kill "$http_pid" 2>/dev/null || true' EXIT
dbus-run-session -- bash -c '
  set -eu
  /usr/bin/gnome-shell --headless --wayland --virtual-monitor=1280x720 \
    --wayland-display=gnome-focus-probe --mode=ubuntu \
    > "$PROBE_ROOT/focus-probe-shell.log" 2>&1 &
  shell_pid=$!
  trap "kill $shell_pid 2>/dev/null || true" EXIT
  sleep 5
  display=$(grep -oE "Using public X11 display :[0-9]+" "$PROBE_ROOT/focus-probe-shell.log" | tail -1 | awk "{print \$5}")
  auth=$(ls -t "/run/user/$(id -u)"/.mutter-Xwaylandauth.* | head -1)
  export DISPLAY="$display" XAUTHORITY="$auth"
  google-chrome --user-data-dir="$PROBE_ROOT/chrome-probe-profile" --no-first-run \
    --disable-extensions --disable-gpu --disable-dev-shm-usage \
    --ozone-platform=x11 --new-window \
    http://127.0.0.1:8866/index.html > "$PROBE_ROOT/focus-probe-chrome.log" 2>&1 &
  chrome_pid=$!
  trap "kill $chrome_pid $shell_pid 2>/dev/null || true" EXIT
  sleep 15
  xwininfo -root -tree | head -40
  chrome_window=$("$PROBE_ROOT/x11-tools/usr/bin/xdotool" search --name FocusProbe | head -1)
  "$PROBE_ROOT/x11-tools/usr/bin/xdotool" windowactivate --sync "$chrome_window"
  sleep 1
  xmessage -name OtherApp "Other application" &
  other_pid=$!
  sleep 2
  other_window=$("$PROBE_ROOT/x11-tools/usr/bin/xdotool" search --name OtherApp | head -1)
  "$PROBE_ROOT/x11-tools/usr/bin/xdotool" windowactivate --sync "$other_window"
  sleep 2
  printf "CHROME_WINDOW=%s OTHER_WINDOW=%s\n" "$chrome_window" "$other_window"
  kill "$other_pid" 2>/dev/null || true
'
