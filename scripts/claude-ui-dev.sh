#!/usr/bin/env bash
# Runs the claude-ui you work in from a clone of this checkout's local main, and refreshes it to that main.
# This checkout is never touched, so building and previewing in it cannot reach the app in use.
# The clone sits beside this checkout as `<checkout>-daily`, or wherever CLAUDE_UI_DAILY says.
set -euo pipefail

script="$(readlink -f "${BASH_SOURCE[0]}")"
# shellcheck source=SCRIPTDIR/app-process.sh
source "$(dirname "$script")/app-process.sh"

DEV="$(dirname "$(dirname "$script")")"
DAILY="${CLAUDE_UI_DAILY:-$DEV-daily}"
STATE="${XDG_CACHE_HOME:-$HOME/.cache}/claude-ui-daily"
LOG="$STATE/refresh.log"

mkdir -p "$STATE"

# Run from a terminal inside the app, this shell ends when the app quits, so the work happens in a detached copy.
# This terminal only follows that copy's log until it is done, and closing it stops nothing.
if [[ -z "${CLAUDE_UI_DEV_DETACHED:-}" ]]; then
  touch "$LOG"
  offset=$(($(stat -c %s "$LOG") + 1))
  CLAUDE_UI_DEV_DETACHED=1 setsid nohup "$script" "$@" >>"$LOG" 2>&1 </dev/null &
  tail -c "+$offset" -f --pid=$! "$LOG"
  exit 0
fi

exec 9>"$STATE/lock"
flock -n 9 || { echo "another refresh is running"; exit 1; }

# Sets RUNNING_PID to the copy running on the default config home, or empty, and stops the script when that copy runs from anywhere but the clone, since it holds the lock the clone's copy needs.
find_running_app() {
  local cwd
  IFS=$'\t' read -r RUNNING_PID cwd < <(app_on_config_home "$DEFAULT_CONFIG_HOME") || return 0
  if [[ "$cwd" != "$DAILY" ]]; then
    echo "claude-ui is running from ${cwd:-another place} on the same config; quit it first, then run this again"
    exit 1
  fi
}

started=$SECONDS
find_running_app
if [[ ! -d "$DAILY/.git" ]]; then
  step "cloning $DEV into $DAILY"
  git clone --quiet "$DEV" "$DAILY"
fi
use_pinned_node "$DAILY"

cd "$DAILY"
if [[ -n "$(git status --porcelain)" ]]; then
  echo "$DAILY has local changes; refusing to move it"
  exit 1
fi
git fetch --quiet origin main
git checkout --quiet --detach FETCH_HEAD
step "updated to $(git log -1 --format='%h %s')"

# Kept inside node_modules, so a clone without its dependencies has no record of installing them.
installed="node_modules/.installed-package-lock"
lock_sum="$(sha256sum package-lock.json | cut -d' ' -f1)"
if [[ "$(cat "$installed" 2>/dev/null)" != "$lock_sum" ]]; then
  step "installing dependencies"
  npm ci --no-audit --no-fund --loglevel=error
  # The electron package fetches its binary on first use rather than on install.
  node node_modules/electron/install.js
  npm run --silent rebuild
  echo "$lock_sum" >"$installed"
fi

# Built while the old app still runs, so a failed build leaves it running.
build_checkout "$DAILY"

find_running_app
if [[ -n "$RUNNING_PID" ]]; then stop_app "$RUNNING_PID" "$DAILY"; fi

launch_app "$DAILY" "$STATE/app.log"
wait_for_window "$LAUNCHED_PID" "$DEFAULT_CONFIG_HOME/claude-ui/logs"
step "done in $((SECONDS - started))s"
