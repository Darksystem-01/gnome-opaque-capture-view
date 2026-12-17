#!/bin/bash
set -eu
root="$PWD/work/mutter-test"
export PROBE_ROOT="$root"
export XDG_DATA_HOME="$root/clickthrough-data"
export XDG_CONFIG_HOME="$root/clickthrough-config"
export GIO_USE_VFS=local
export LD_LIBRARY_PATH="$root/x11-tools/usr/lib/x86_64-linux-gnu"
mkdir -p "$XDG_CONFIG_HOME/dconf"
dbus-run-session -- bash -c '
  set -eu
  gsettings set org.gnome.shell enabled-extensions "[\"transparent-window@pbxqdown.github.com\"]"
  gsettings set org.gnome.shell disable-user-extensions false
  /usr/bin/gnome-shell --headless --wayland --virtual-monitor=1280x720 \
    --wayland-display=gnome-clickthrough-probe --mode=ubuntu \
    > "$PROBE_ROOT/clickthrough-shell.log" 2>&1 &
  shell_pid=$!
  trap "kill $shell_pid 2>/dev/null || true" EXIT
  sleep 5
  display=$(grep -oE "Using public X11 display :[0-9]+" "$PROBE_ROOT/clickthrough-shell.log" | tail -1 | awk "{print \$5}")
  auth=$(ls -t "/run/user/$(id -u)"/.mutter-Xwaylandauth.* | head -1)
  export DISPLAY="$display" XAUTHORITY="$auth"
  xmessage -name LowerClickTest -geometry 700x500+100+100 LowerWindow &
  lower_pid=$!
  xmessage -name UpperClickTest -geometry 500x300+200+150 UpperWindow &
  upper_pid=$!
  trap "kill $lower_pid $upper_pid $shell_pid 2>/dev/null || true" EXIT
  sleep 2
  tool="$PROBE_ROOT/x11-tools/usr/bin/xdotool"
  upper=$($tool search --name UpperClickTest | head -1)
  lower=$($tool search --name LowerClickTest | head -1)
  $tool windowactivate --sync "$upper"
  $tool getwindowgeometry --shell "$upper"
  $tool getwindowgeometry --shell "$lower"
  sleep 9
  printf "UPPER=%s LOWER=%s FOCUS_BEFORE_CLICK=%s\n" "$upper" "$lower" "$($tool getwindowfocus)"
  $tool mousemove 300 250 click 1
  sleep 1
  printf "FOCUS_AFTER_CLICK=%s NAME=%s\n" "$($tool getwindowfocus)" "$($tool getwindowfocus getwindowname)"
  sleep 8
  grep "CLICKTEST" "$PROBE_ROOT/clickthrough-shell.log" || true
'
