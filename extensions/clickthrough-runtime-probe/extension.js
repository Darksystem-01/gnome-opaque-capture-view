import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export default class RuntimeProbe extends Extension {
    enable() {
        const uuid = 'transparent-window@pbxqdown.github.com';
        const ext = Main.extensionManager.lookup(uuid);
        const instance = ext?.stateObj;
        const result = {
            state: ext?.state,
            hasClickThroughMethod: typeof instance?._disableActorInput === 'function',
            hasRestoreMethod: typeof instance?._restorePassThrough === 'function',
            panelIconPresent: Boolean(Main.panel.statusArea[uuid]),
        };
        GLib.file_set_contents('/tmp/clickthrough-runtime-status.json', JSON.stringify(result));
    }

    disable() {}
}
