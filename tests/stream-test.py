import gi
import os
gi.require_version('Gio', '2.0')
gi.require_version('GLib', '2.0')
gi.require_version('Gst', '1.0')
from gi.repository import Gio, GLib, Gst

Gst.init(None)
bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
name = 'org.gnome.Mutter.ScreenCast'
root = '/org/gnome/Mutter/ScreenCast'
def call(path, interface, method, params):
    return bus.call_sync(name, path, interface, method, params,
                         None, Gio.DBusCallFlags.NONE, 5000, None)

session = call(root, name, 'CreateSession', GLib.Variant('(a{sv})', ({},))).unpack()[0]
stream = call(session, name + '.Session', 'RecordMonitor',
              GLib.Variant('(sa{sv})', ('', {'is-recording': GLib.Variant('b', True)}))).unpack()[0]
state = {'node': None}
loop = GLib.MainLoop()
def signal_cb(connection, sender, path, interface, signal, params):
    state['node'] = params.unpack()[0]
    loop.quit()
bus.signal_subscribe(name, name + '.Stream', 'PipeWireStreamAdded',
                     stream, None, Gio.DBusSignalFlags.NONE, signal_cb)
call(session, name + '.Session', 'Start', None)
GLib.timeout_add_seconds(5, lambda: loop.quit() or False)
loop.run()
print('PipeWire node:', state['node'], flush=True)
if state['node'] is not None:
    pipeline = Gst.parse_launch(
        f'pipewiresrc path={state["node"]} do-timestamp=true ! '
        'videoconvert ! pngenc ! filesink location=' +
        os.environ.get('STREAM_OUTPUT', 'work/mutter-test/stream.png'))
    pipeline.set_state(Gst.State.PLAYING)
    GLib.timeout_add_seconds(3, lambda: loop.quit() or False)
    loop.run()
    pipeline.set_state(Gst.State.NULL)
call(session, name + '.Session', 'Stop', None)
