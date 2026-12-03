#!/usr/bin/env bash
# Builds the checkout it is run in, or the one given, and opens it in a window of its own beside the claude-ui you work in.
# The preview runs on a fresh copy of that app's settings and layout and none of its other data, so restarting it ends none of your sessions.
# Running it again closes the checkout's previous preview first.
set -euo pipefail

script="$(readlink -f "${BASH_SOURCE[0]}")"
# shellcheck source=SCRIPTDIR/app-process.sh
source "$(dirname "$script")/app-process.sh"

checkout="$(git -C "${1:-.}" rev-parse --show-toplevel)"
if ! grep -q '"name": "claude-ui"' "$checkout/package.json" 2>/dev/null; then
  echo "$checkout is not a claude-ui checkout"
  exit 1
fi

# One per checkout, since previews on one config home would hold one single-instance lock.
STATE="${XDG_CACHE_HOME:-$HOME/.cache}/claude-ui-preview/$(basename "$checkout")-$(echo -n "$checkout" | sha256sum | cut -c1-8)"
PREVIEW_HOME="$STATE/config-home"
mkdir -p "$PREVIEW_HOME/claude-ui"

use_pinned_node "$checkout"
build_checkout "$checkout"

if IFS=$'\t' read -r pid cwd < <(app_on_config_home "$PREVIEW_HOME"); then stop_app "$pid" "$cwd"; fi

step "copying the settings and layout"
rm -rf "$PREVIEW_HOME/claude-ui/config"
cp -r "$DEFAULT_CONFIG_HOME/claude-ui/config" "$PREVIEW_HOME/claude-ui/"
# git reads a config file and its default ignore file under the config home, and without them would list every file ignored there as new.
if [[ -d "$DEFAULT_CONFIG_HOME/git" ]]; then
  rm -rf "$PREVIEW_HOME/git"
  cp -r "$DEFAULT_CONFIG_HOME/git" "$PREVIEW_HOME/"
fi

# gh keeps its login under the config home too, and without it every repository's pull requests fail to load.
# A cache of its own as well: the app keeps what it read of the sessions there for one build, and a preview sharing yours would leave each of you to read them all again after the other.
launch_app "$checkout" "$STATE/app.log" XDG_CONFIG_HOME="$PREVIEW_HOME" XDG_CACHE_HOME="$STATE/cache-home" GH_CONFIG_DIR="${GH_CONFIG_DIR:-$DEFAULT_CONFIG_HOME/gh}"
wait_for_window "$LAUNCHED_PID" "$PREVIEW_HOME/claude-ui/logs"
