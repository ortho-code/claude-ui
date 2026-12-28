# The `claude-ui` command

`claude-ui` asks the running app to do something, so you, a script or a claude session can do it without a click.
It works by its name in the claude sessions the app starts, and in the commands claude runs there; with claude's own Bash sandbox on, which it is not until you switch it on, allow it to write to the app's data folder, where the command leaves what it asks.
`claude-ui` alone lists what there is, `claude-ui plugin` what it does with plugins, and `--help` after any of them says more about it.

## The commands

| Command | What it does |
|---|---|
| `claude-ui plugin list` | Lists every plugin, the app's own included, by name: `on`, `off`, or `not in force` with why, and what is wrong with the window code of one that is on. |
| `claude-ui plugin status <plugin>` | Says the same of one plugin. |
| `claude-ui plugin reload <plugin>` | Loads the plugin's newest code, as **Load again** in the app does ([Window code](plugins.md#window-code)), and says whether it loaded. |
| `claude-ui plugin on <plugin>` | Switches the plugin on in `settings.json`, and says whether its window code loaded. |
| `claude-ui plugin off <plugin>` | Switches the plugin off in `settings.json`, its options kept, and names the plugins that went with it because they require it. |

`<plugin>` is the plugin's full name, its vendor's and its own, such as `acme/tracker`.
`reload` never switches a plugin on: for one that is off it says how to, and stops.

```
$ claude-ui plugin reload acme/tracker
acme/tracker is not loaded: threw in activate: list is not defined
$ claude-ui plugin reload acme/tracker
acme/tracker is loaded.
$ claude-ui plugin off acme/tracker
acme/tracker is off.
```

## Whether it worked

What was done is printed as output and what was not as an error, and the exit code tells a script which:

| Exit code | When |
|---|---|
| 0 | It was done. |
| 1 | The app did not do it, and says why. |
| 2 | What was typed is not a command it has, or its arguments are wrong. |
| 3 | The app gave no answer: it is not running, or was not done within ten seconds. |

The app goes on with a command it has taken after those ten seconds, which the message says as "still working on it", so ask `status` later to see how the plugin stands: this can happen in the first minute after an update, while the app reads all your sessions afresh.
`list` and `status` leave with 0 whatever state a plugin is in; `status` leaves with 1 for a name no plugin has.

## Outside the app's sessions

The command is `bin/claude-ui` in the app's own data folder, `~/.config/claude-ui` on Linux, or `claude-ui` under `$XDG_CONFIG_HOME` where that is set, and `~/Library/Application Support/claude-ui` on macOS, whose space needs quotes; it can be run by that path from any terminal.
The app writes it each time it starts, and it asks the app that wrote it, so where two copies of the app run on data folders of their own, each session asks the copy it runs in.
