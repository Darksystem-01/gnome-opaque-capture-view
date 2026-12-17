import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {scrollOpacity, pickWindowAt} from './lib/transparency.js';

const Indicator = GObject.registerClass({
    Signals: {
        'toggle-transparency': {},
    },
}, class Indicator extends PanelMenu.Button {
    _init(metadataPath) {
        super._init(0.0, 'Transparent Window');
        
        // Create icon using custom asset
        this._icon = new St.Icon({
            gicon: Gio.icon_new_for_string(metadataPath + '/icon.jpg'),
            style_class: 'system-status-icon',
        });
        this.add_child(this._icon);

        // Connect left-click to toggle transparency
        this.connect('button-press-event', (actor, event) => {
            if (event.get_button() === 1) { // Left click
                this.emit('toggle-transparency');
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }
    
});

export default class TransparentWindowExtension extends Extension {
    enable() {
        // Load GSettings first
        this._settings = this.getSettings();
        
        this._debug('TransparentWindow: Enabling extension');
        
        // Create and add panel indicator
        this._indicator = new Indicator(this.metadata.path);
        Main.panel.addToStatusArea(this.uuid, this._indicator);

        // Make sure button-press-event is propagated correctly on gnome 49 and 50        
        this._indicator.clear_actions()
        
        // Initialize state
        this._passThrough = null;
        
        // Connect toggle signal
        this._toggleId = this._indicator.connect('toggle-transparency', () => {
            this._toggleWindowTransparency();
        });

        // Alt+scroll transparency state
        this._altHeld = false;
        this._overlays = [];
        // Cache the trigger modifier mask; refresh it when the setting changes.
        this._modMask = this._modifierMask();
        this._modifierChangedId = this._settings.connect('changed::modifier-key', () => {
            this._modMask = this._modifierMask();
            this._exitScrollMode(); // avoid getting stuck if changed mid-gesture
            this._altHeld = false;
            this._maybeWarnModifierConflict();
        });
        this._startModifierWatch();
        this._maybeWarnModifierConflict();

        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 11000, () => {
            const w = global.display.get_focus_window();
            console.log('CLICKTEST BEFORE', w?.get_title(), w?.get_compositor_private()?.reactive);
            this._toggleWindowTransparency();
            console.log('CLICKTEST AFTER', this._passThrough?.window?.get_title(), this._passThrough?.actor?.opacity, this._passThrough?.actor?.reactive, this._passThrough?.window?.is_above());
            return GLib.SOURCE_REMOVE;
        });
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 14000, () => {
            try {
                const seat = Clutter.get_default_backend().get_default_seat();
                const pointer = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
                this._testPointer = pointer;
                const time = GLib.get_monotonic_time();
                pointer.notify_absolute_motion(time, 640, 360);
                pointer.notify_button(time + 10000, 1, Clutter.ButtonState.PRESSED);
                GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
                    pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.RELEASED);
                    return GLib.SOURCE_REMOVE;
                });
                console.log('CLICKTEST VIRTUAL INPUT SENT');
            } catch (e) { console.log('CLICKTEST VIRTUAL INPUT ERROR', String(e)); }
            return GLib.SOURCE_REMOVE;
        });
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 15500, () => {
            try {
                const seat = Clutter.get_default_backend().get_default_seat();
                const keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
                this._testKeyboard = keyboard;
                const time = GLib.get_monotonic_time();
                keyboard.notify_keyval(time, 0x61, Clutter.KeyState.PRESSED);
                keyboard.notify_keyval(time + 10000, 0x61, Clutter.KeyState.RELEASED);
                console.log('CLICKTEST VIRTUAL KEY SENT');
            } catch (e) { console.log('CLICKTEST VIRTUAL KEY ERROR', String(e)); }
            return GLib.SOURCE_REMOVE;
        });
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 17000, () => {
            try {
                const shot = new Shell.Screenshot();
                const file = Gio.File.new_for_path('/home/user/Documents/Codex/2026-12-16/qara-hozirda-ekranni-video-ga-olganimda/work/mutter-test/clickthrough-local-view.png');
                const stream = file.replace(null, false, Gio.FileCreateFlags.NONE, null);
                shot.screenshot(false, stream, (obj, result) => {
                    try {
                        obj.screenshot_finish(result);
                        stream.close(null);
                        console.log('CLICKTEST LOCAL SCREENSHOT SAVED');
                    } catch (e) { console.log('CLICKTEST LOCAL SCREENSHOT ERROR', String(e)); }
                });
            } catch (e) { console.log('CLICKTEST LOCAL SCREENSHOT ERROR', String(e)); }
            return GLib.SOURCE_REMOVE;
        });
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 19000, () => {
            let picked = global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, 640, 360);
            console.log('CLICKTEST PICK', picked?.constructor?.name, picked?.reactive);
            while (picked && picked !== global.stage) {
                if (picked.meta_window) console.log('CLICKTEST PICK WINDOW', picked.meta_window.get_title());
                picked = picked.get_parent();
            }
            console.log('CLICKTEST REACTIVITY', JSON.stringify([...this._passThrough.reactivity].map(([a, old]) => [a.constructor.name, a.reactive, old])));
            console.log('CLICKTEST WINDOWS', JSON.stringify(global.get_window_actors().map(a => [a.meta_window?.get_title(), a.x, a.y, a.width, a.height, a.reactive, a.meta_window?.is_above(), a.meta_window?.get_layer()])));
            console.log('CLICKTEST STACK', JSON.stringify(global.window_group.get_children().filter(a => a.meta_window).map(a => a.meta_window.get_title())));
            console.log('CLICKTEST FOCUS AFTER POINTER', global.display.get_focus_window()?.get_title(), this._passThrough?.window?.is_above(), this._passThrough?.actor?.opacity);
            return GLib.SOURCE_REMOVE;
        });
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 30000, () => {
            const state = this._passThrough;
            const actor = state?.actor;
            const window = state?.window;
            this._toggleWindowTransparency();
            console.log('CLICKTEST RESTORED', this._passThrough === null, actor?.opacity, window?.is_above(), JSON.stringify(actor?.get_children().map(c => c.reactive)));
            return GLib.SOURCE_REMOVE;
        });
        this._debug('TransparentWindow: Extension enabled successfully');
    }

    disable() {
        this._debug('TransparentWindow: Disabling extension');
        this._restorePassThrough();

        // Tear down Alt+scroll machinery
        if (this._pollId) {
            GLib.source_remove(this._pollId);
            this._pollId = null;
        }
        if (this._modifierChangedId) {
            this._settings.disconnect(this._modifierChangedId);
            this._modifierChangedId = null;
        }
        this._exitScrollMode();
        this._altHeld = false;

        if (this._indicator) {
            if (this._toggleId) {
                this._indicator.disconnect(this._toggleId);
                this._toggleId = null;
            }
            this._indicator.destroy();
            this._indicator = null;
        }
        
        this._settings = null;
        
        this._debug('TransparentWindow: Extension disabled successfully');
    }

    // --- Alt+scroll transparency ---

    _modifierMask() {
        // Map the configured modifier name to its Clutter mask bit. Multiple
        // options are offered so users on non-US keyboards can pick one that
        // actually maps to a usable modifier on their layout.
        switch (this._settings.get_string('modifier-key')) {
            case 'ctrl':
                return Clutter.ModifierType.CONTROL_MASK;
            case 'super':
                // Super shows up as MOD4 on most setups; accept SUPER too.
                return Clutter.ModifierType.MOD4_MASK | Clutter.ModifierType.SUPER_MASK;
            case 'shift':
                return Clutter.ModifierType.SHIFT_MASK;
            case 'altgr':
                // AltGr / right Alt (ISO_Level3_Shift) is MOD5 on most layouts.
                return Clutter.ModifierType.MOD5_MASK;
            case 'alt':
            default:
                return Clutter.ModifierType.MOD1_MASK;
        }
    }

    _maybeWarnModifierConflict() {
        // If the scroll modifier equals GNOME's "Window Action Key"
        // (mouse-button-modifier), our overlay grabs pointer events while it is
        // held, so drag-to-move / click-to-raise stop working. Warn to the
        // journal so this is discoverable via `journalctl` without guessing.
        const wm = new Gio.Settings({schema_id: 'org.gnome.desktop.wm.preferences'});
        const value = wm.get_string('mouse-button-modifier');
        let wmMod = null;
        if (value) {
            if (value.includes('Super')) wmMod = 'super';
            else if (value.includes('Alt')) wmMod = 'alt';
            else if (value.includes('Control') || value.includes('Primary')) wmMod = 'ctrl';
            else if (value.includes('Shift')) wmMod = 'shift';
        }
        if (wmMod && wmMod === this._settings.get_string('modifier-key')) {
            console.warn(`TransparentWindow: scroll modifier "${wmMod}" matches GNOME's ` +
                `window-action-key (${value}); holding it to drag/raise windows will not ` +
                `work while scrolling transparency. Change the modifier in preferences.`);
        }
    }

    _startModifierWatch() {
        // No global "modifier pressed" event exists on GNOME 45+, so poll the
        // live modifier state from the cursor tracker instead (cheap C call).
        // 100ms keeps wakeups low while staying responsive.
        if (this._pollId) {
            GLib.source_remove(this._pollId);
        }
        this._pollId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
            const [, , mods] = global.get_pointer();
            const held = !!(mods & this._modMask);
            if (held && !this._altHeld) {
                this._enterScrollMode();
            } else if (!held && this._altHeld) {
                this._exitScrollMode();
            }
            this._altHeld = held;
            return GLib.SOURCE_CONTINUE;
        });
    }

    _enterScrollMode() {
        if (this._overlays.length > 0) {
            return; // already active
        }
        this._debug('TransparentWindow: Alt held, capturing scroll');
        for (const monitor of Main.layoutManager.monitors) {
            const overlay = new St.Widget({reactive: true});
            overlay.set_size(monitor.width, monitor.height);
            overlay.set_position(monitor.x, monitor.y);
            const sigId = overlay.connect('scroll-event', (actor, event) => {
                return this._onScroll(actor, event);
            });
            Main.layoutManager.addChrome(overlay);
            this._overlays.push([overlay, sigId]);
        }
    }

    _exitScrollMode() {
        if (!this._overlays || this._overlays.length === 0) {
            return;
        }
        this._debug('TransparentWindow: releasing scroll capture');
        for (const [overlay, sigId] of this._overlays) {
            overlay.disconnect(sigId);
            Main.layoutManager.removeChrome(overlay);
            overlay.destroy();
        }
        this._overlays = [];
    }

    _getWindowActorAtPointer() {
        const [px, py] = global.get_pointer();
        // Build plain rects (bottom-to-top) and delegate hit-testing to pure logic.
        const rects = global.get_window_actors().map(actor => {
            const [x, y] = actor.get_position();
            const [width, height] = actor.get_size();
            return {x, y, width, height, visible: actor.visible, actor};
        });
        const hit = pickWindowAt(px, py, rects);
        return hit ? hit.actor : null;
    }

    _onScroll(_actor, event) {
        const windowActor = this._getWindowActorAtPointer();
        if (!windowActor) {
            return Clutter.EVENT_PROPAGATE;
        }

        const step = this._settings.get_int('opacity-step');
        const minOpacity = this._settings.get_int('min-opacity');

        let direction = null;
        let smoothDy = 0;
        switch (event.get_scroll_direction()) {
            case Clutter.ScrollDirection.UP:
                direction = 'up';
                break;
            case Clutter.ScrollDirection.DOWN:
                direction = 'down';
                break;
            case Clutter.ScrollDirection.SMOOTH:
                direction = 'smooth';
                smoothDy = event.get_scroll_delta()[1];
                break;
        }

        const next = scrollOpacity(windowActor.opacity, direction, step, minOpacity, smoothDy);
        if (next === null) {
            return Clutter.EVENT_PROPAGATE;
        }

        windowActor.opacity = next;
        this._debug('TransparentWindow: Alt+scroll opacity ->', next);
        return Clutter.EVENT_STOP;
    }
    
    _disableActorInput(actor, state) {
        if (state.reactivity.has(actor))
            return;

        state.reactivity.set(actor, actor.reactive);
        actor.reactive = false;
        state.signals.push([actor, actor.connect('child-added', (_parent, child) => {
            this._disableActorInput(child, state);
        })]);
        for (const child of actor.get_children())
            this._disableActorInput(child, state);
    }

    _restorePassThrough() {
        const state = this._passThrough;
        if (!state)
            return;
        this._passThrough = null;

        for (const [actor, id] of state.signals) {
            try { actor.disconnect(id); } catch (_) { /* actor was destroyed */ }
        }
        for (const [actor, reactive] of state.reactivity) {
            try { actor.reactive = reactive; } catch (_) { /* actor was destroyed */ }
        }
        if (state.focusChangedId) {
            global.display.disconnect(state.focusChangedId);
            state.focusChangedId = null;
        }
        if (state.raiseIdleId) {
            GLib.source_remove(state.raiseIdleId);
            state.raiseIdleId = null;
        }
        try { state.actor.opacity = state.opacity; } catch (_) { /* window closed */ }
        if (state.unmanagedId) {
            try { state.window.disconnect(state.unmanagedId); } catch (_) { /* window closed */ }
        }
        if (!state.wasAbove) {
            try { state.window.unmake_above(); } catch (_) { /* window closed */ }
        }
    }

    _toggleWindowTransparency() {
        // The focused window changes once the user clicks the window beneath.
        // The next icon click must restore the original window, not change the new focus.
        if (this._passThrough) {
            this._restorePassThrough();
            return;
        }

        const focusWindow = global.display.get_focus_window();
        if (!focusWindow) {
            this._debug('TransparentWindow: No focused window found');
            return;
        }
        
        const windowActor = focusWindow.get_compositor_private();
        if (!windowActor) {
            this._debug('TransparentWindow: No window actor found');
            return;
        }
        
        const state = {
            window: focusWindow,
            actor: windowActor,
            opacity: windowActor.opacity,
            wasAbove: focusWindow.is_above(),
            reactivity: new Map(),
            signals: [],
            unmanagedId: null,
            focusChangedId: null,
            raiseIdleId: null,
        };

        try {
            focusWindow.make_above();
            this._disableActorInput(windowActor, state);
            const opacityPercent = this._settings.get_int('opacity-level');
            windowActor.opacity = Math.round((opacityPercent / 100) * 255);
            this._passThrough = state;
            state.unmanagedId = focusWindow.connect('unmanaged', () => {
                this._restorePassThrough();
            });
            state.focusChangedId = global.display.connect('notify::focus-window', () => {
                if (global.display.get_focus_window() === focusWindow || state.raiseIdleId)
                    return;
                state.raiseIdleId = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                    state.raiseIdleId = null;
                    if (this._passThrough === state)
                        focusWindow.raise();
                    return GLib.SOURCE_REMOVE;
                });
            });
        } catch (error) {
            this._passThrough = state;
            this._restorePassThrough();
            console.error('TransparentWindow: Could not enable click-through:', error);
        }
    }
    
    _debug(...args) {
        if (this._settings && this._settings.get_boolean('debug-mode')) {
            console.log(...args);
        }
    }
}
