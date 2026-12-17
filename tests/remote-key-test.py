import gi
import time

gi.require_version('Gio', '2.0')
gi.require_version('GLib', '2.0')
from gi.repository import Gio, GLib

name = 'org.gnome.Mutter.RemoteDesktop'
bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)


def call(path, interface, method, params=None):
    return bus.call_sync(name, path, interface, method, params,
                         None, Gio.DBusCallFlags.NONE, 5000, None)


time.sleep(14.5)
session = call('/org/gnome/Mutter/RemoteDesktop', name, 'CreateSession').unpack()[0]
call(session, name + '.Session', 'Start')
call(session, name + '.Session', 'NotifyKeyboardKeysym', GLib.Variant('(ub)', (0x61, True)))
time.sleep(0.15)
call(session, name + '.Session', 'NotifyKeyboardKeysym', GLib.Variant('(ub)', (0x61, False)))
call(session, name + '.Session', 'Stop')
print('Remote Desktop key sent', flush=True)
