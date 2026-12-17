import gi

gi.require_version('Gtk', '4.0')
from gi.repository import Gtk, GLib, Gdk

app = Gtk.Application(application_id='org.example.OpaqueClickthroughFixture')


def activate(application):
    css = Gtk.CssProvider()
    css.load_from_data(b'''
        .browser { background: #ffffff; color: #111111; font-size: 44px; }
        .browser.clicked { background: #ff3030; }
        .terminal { background: #000000; color: #eeeeee; font-size: 44px; }
    ''')
    Gtk.StyleContext.add_provider_for_display(
        Gdk.Display.get_default(), css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)

    browser = Gtk.ApplicationWindow(application=application, title='Brave browser test')
    browser.set_default_size(1100, 620)
    browser.maximize()
    browser_button = Gtk.Button(label='BRAVE BROWSER')
    browser_button.add_css_class('browser')
    browser.set_child(browser_button)
    browser.connect('notify::is-active', lambda window, _pspec:
                    print('BRAVE ACTIVE', window.is_active(), flush=True))

    gesture = Gtk.GestureClick()
    gesture.set_propagation_phase(Gtk.PropagationPhase.CAPTURE)
    gesture.connect('pressed', lambda *_args: print('BRAVE PRESS', flush=True))
    gesture.connect('released', lambda *_args: print('BRAVE RELEASE', flush=True))
    browser_button.add_controller(gesture)

    def clicked(*_args):
        browser_button.add_css_class('clicked')
        browser_button.set_label('BRAVE CLICKED')
        print('BRAVE CLICKED', flush=True)
    browser_button.connect('clicked', clicked)

    keys = Gtk.EventControllerKey()
    def key_pressed(_controller, keyval, *_args):
        print('BRAVE KEY', Gdk.keyval_name(keyval), flush=True)
        browser_button.set_label('BRAVE KEY PRESSED')
        return False
    keys.connect('key-pressed', key_pressed)
    keys.set_propagation_phase(Gtk.PropagationPhase.CAPTURE)
    browser_button.add_controller(keys)
    browser.present()

    def show_terminal():
        terminal = Gtk.ApplicationWindow(application=application, title='Terminal test')
        terminal.set_default_size(1100, 620)
        terminal.maximize()
        terminal_box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        terminal_box.add_css_class('terminal')
        terminal_box.append(Gtk.Label(label='TERMINAL RECORDING TEST'))
        terminal.set_child(terminal_box)
        terminal.present()
        return GLib.SOURCE_REMOVE

    GLib.timeout_add(500, show_terminal)


app.connect('activate', activate)
app.run()
