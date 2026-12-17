import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const INITIAL_DELAY_SEC = 2;
const RETRY_INTERVAL_SEC = 5;
const MAX_ATTEMPTS = 12;
const DBUS_TIMEOUT_MS = 10000;

export default class ScreencastRecoveryExtension extends Extension {
    enable() {
        this._cancellable = new Gio.Cancellable();
        this._timeoutId = 0;
        this._attempts = 0;

        if (Main.screenshotUI?._screencastSupported)
            return;

        this._scheduleCheck(INITIAL_DELAY_SEC);
    }

    disable() {
        if (this._timeoutId) {
            GLib.Source.remove(this._timeoutId);
            this._timeoutId = 0;
        }

        if (this._cancellable) {
            this._cancellable.cancel();
            this._cancellable = null;
        }
    }

    _scheduleCheck(delaySec) {
        if (this._timeoutId) {
            GLib.Source.remove(this._timeoutId);
            this._timeoutId = 0;
        }

        this._timeoutId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT,
            delaySec,
            () => {
                this._timeoutId = 0;
                this._probeScreencast().catch(e => {
                    if (!e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                        logError(e, 'screencast-recovery probe failed');
                });
                return GLib.SOURCE_REMOVE;
            }
        );
    }

    async _probeScreencast() {
        const ui = Main.screenshotUI;
        if (!ui || ui._screencastSupported || this._cancellable?.is_cancelled())
            return;

        this._attempts++;

        try {
            const reply = await new Promise((resolve, reject) => {
                Gio.DBus.session.call(
                    'org.gnome.Shell.Screencast',
                    '/org/gnome/Shell/Screencast',
                    'org.freedesktop.DBus.Properties',
                    'Get',
                    new GLib.Variant('(ss)', ['org.gnome.Shell.Screencast', 'ScreencastSupported']),
                    new GLib.VariantType('(v)'),
                    Gio.DBusCallFlags.NONE,
                    DBUS_TIMEOUT_MS,
                    this._cancellable,
                    (conn, res) => {
                        try {
                            resolve(conn.call_finish(res));
                        } catch (err) {
                            reject(err);
                        }
                    }
                );
            });

            if (this._cancellable?.is_cancelled())
                return;

            const supported = reply.get_child_value(0).get_variant().get_boolean();
            if (supported) {
                if (ui._screencastProxy && !ui._screencastProxy.g_name_owner) {
                    try {
                        await ui._screencastProxy.init_async(GLib.PRIORITY_DEFAULT, this._cancellable);
                    } catch {
                        // Proxy may already have failed its one-time init; D-Bus method calls still work.
                    }
                }

                ui._screencastSupported = true;
                ui._syncCastButton();
                log('screencast-recovery: restored screencast support');
                return;
            }
        } catch (e) {
            if (e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                return;
        }

        if (this._attempts < MAX_ATTEMPTS && !this._cancellable?.is_cancelled())
            this._scheduleCheck(RETRY_INTERVAL_SEC);
    }
}
