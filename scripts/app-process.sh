# shellcheck shell=bash
# Sourced by claude-ui-dev.sh and claude-ui-preview.sh: finding, building, starting and stopping a copy of the app run from a checkout.
# Linux only, since it reads /proc.

# The app holds a single-instance lock per config home, so a copy started on a config home another copy runs on quits at once.
# shellcheck disable=SC2034 # read by the scripts that source this file
DEFAULT_CONFIG_HOME="${XDG_CONFIG_HOME:-$HOME/.config}"

step() { echo "==> $(date '+%T') $*"; }

# Puts the node that the checkout's mise.toml pins on the PATH, where mise is installed; otherwise the node already on it runs.
use_pinned_node() {
  if command -v mise >/dev/null; then
    mise trust --quiet "$1"
    eval "$(mise activate bash --shims)"
  fi
}

# The copy running on a config home, as its pid and the checkout it runs from, tab-separated; nothing when none does.
# Chromium overwrites a process's environment block, so the config home is read from the single-instance lock a copy holds in it, a link naming its host and pid.
# A lock whose pid is gone is one a crashed copy left, which Chromium treats as free too.
app_on_config_home() {
  local lock pid
  lock="$(readlink "$1/claude-ui/SingletonLock" 2>/dev/null)" || return 0
  pid="${lock##*-}"
  if kill -0 "$pid" 2>/dev/null; then
    printf '%s\t%s\n' "$pid" "$(readlink "/proc/$pid/cwd")"
  fi
}

# Builds without the build's own output unless it fails.
build_checkout() {
  local out
  step "building $1"
  if ! out="$(cd "$1" && npm run --silent build 2>&1)"; then
    echo "$out"
    echo "the build failed"
    return 1
  fi
}

# Quits a running copy the way closing its window does, so its sessions are stopped cleanly.
stop_app() {
  step "closing the app running from $2 (pid $1)"
  kill -TERM "$1"
  timeout 15 tail --pid="$1" -f /dev/null || { echo "pid $1 did not quit within 15s"; return 1; }
}

# Starts a copy from a checkout, detached so it outlives the shell that started it, and sets LAUNCHED_PID.
# Any further arguments are VAR=value pairs added to its environment.
launch_app() {
  local checkout=$1 log=$2
  shift 2
  local electron env_extra=("$@")
  # A worktree inside the repository has no node_modules of its own and finds Electron in the main checkout's, the way `npm start` does.
  electron="$(cd "$checkout" && node -p "require('electron')")"
  # A shell that is not a login one inherits the WSL interop socket of whichever WSL session started it, and when that session's relay breaks every Windows call the app makes hangs; init's socket stays up.
  if [[ -S /run/WSL/1_interop ]]; then env_extra+=(WSL_INTEROP=/run/WSL/1_interop); fi
  # Descriptor 9 is a caller's lock, which the app would otherwise hold for as long as it runs.
  env -C "$checkout" "${env_extra[@]}" setsid nohup "$electron" --no-sandbox . >>"$log" 2>&1 </dev/null 9>&- &
  LAUNCHED_PID=$!
  step "starting the app from $checkout (pid $LAUNCHED_PID); it reads every session before its window opens"
}

# Waits until the copy's window has loaded, which its log says with a `layout <file>: read` line in the file whose header names its pid.
wait_for_window() {
  local pid=$1 logs=$2 timeout=300 launched=$SECONDS next_tick=10 log
  while ((SECONDS - launched < timeout)); do
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "the app quit during startup; see the newest file in $logs"
      return 1
    fi
    log="$(grep -l "pid $pid," "$logs"/claude-ui-*.log 2>/dev/null | tail -1 || true)"
    if [[ -n "$log" ]] && grep -q ' layout .*: read' "$log"; then
      step "window up after $((SECONDS - launched))s"
      return 0
    fi
    if ((SECONDS - launched >= next_tick)); then
      echo "    still starting, $((SECONDS - launched))s"
      next_tick=$((next_tick + 10))
    fi
    sleep 1
  done
  echo "no window after ${timeout}s; the app is still running, see the newest file in $logs"
  return 1
}
