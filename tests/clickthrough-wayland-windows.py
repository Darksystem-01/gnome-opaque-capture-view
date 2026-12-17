import gi

gi.require_version('Gtk', '4.0')
from gi.repository import Gtk, GLib

app = Gtk.Application(application_id='org.example.ClickthroughWaylandTest')


def activate(application):
    lower = Gtk.ApplicationWindow(application=application, title='LowerWaylandTest')
    lower.set_default_size(700, 500)
    lower.set_child(Gtk.Label(label='LOWER WAYLAND WINDOW'))
    lower.present()

    def show_upper():
        upper = Gtk.ApplicationWindow(application=application, title='UpperWaylandTest')
        upper.set_default_size(500, 300)
        upper.set_child(Gtk.Label(label='UPPER WAYLAND WINDOW'))
        upper.present()
        return GLib.SOURCE_REMOVE

    GLib.timeout_add(500, show_upper)


app.connect('activate', activate)
app.run()
