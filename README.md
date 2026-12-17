# GNOME opaque capture and transparent window

This repository contains GNOME window transparency and screencast source code for Ubuntu GNOME 50.1:

- `mutter-50.1-ubuntu/` — modified Mutter 50.1 source tree based on Ubuntu package `50.1-0ubuntu2.6`. The changes include an opt-in capture opacity override and window stacking adjustment.
- `extensions/transparent-window@pbxqdown.github.com/` — modified Transparent Window GNOME Shell extension with panel toggle and click-through behavior. Based on [pbxqdown's extension](https://github.com/pbxqdown/gnome-shell-extension-transparent-window).
- `extensions/screencast-recovery@local/` — local GNOME screencast service recovery extension.
- `extensions/clickthrough-runtime-probe/` — experimental runtime probe.
- `bin/` and `systemd/user/` — launcher, failure fallback, diagnostics, and the user service override.
- `tests/` — exploratory GNOME, screencast, and click-through test scripts.
- `history/` — earlier extension source snapshots.

The Mutter source is included so the exact edited files are available together with the surrounding version-specific code. Its upstream license and Debian packaging information remain in `mutter-50.1-ubuntu/`. Temporary builds, downloaded packages, binaries, logs, and captured desktop frames are excluded.

**Status:** the opaque-capture Mutter build was experimental. Its safety fallback disables the local build after incompatible or crashing sessions. This repository is a source archive, not an automatic installer or a claim that the patch is safe on other GNOME versions. Paths in helper scripts use the placeholder `/home/user`; adapt them before use. Machine-specific settings and hardware identifiers are intentionally omitted.

The browser Focus Guard extension is maintained separately at [focus-guard-extension](https://github.com/Darksystem-01/focus-guard-extension).
