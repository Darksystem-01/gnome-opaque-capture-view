import gi
gi.require_version('Gtk', '4.0')
from gi.repository import Gtk
app = Gtk.Application(application_id='org.example.OpacityTest')
def activate(app):
    win = Gtk.ApplicationWindow(application=app, title='Opacity test')
    win.set_default_size(900, 550)
    win.set_child(Gtk.Label(label='OPAQUE RECORDING TEST'))
    win.present()
app.connect('activate', activate)
app.run()
