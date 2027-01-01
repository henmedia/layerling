#!/bin/sh
# Starts layerling from this checkout on Linux and macOS: updates it first (when
# it is a git copy without local changes), starts the server, waits until it
# answers, and only then opens the browser. Ctrl+C stops the server again.
# The Windows counterpart is start-layerling.cmd.
self="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(dirname "$0")/.." || exit 1
# Homebrew on macOS installs into /opt/homebrew/bin (Apple Silicon) or /usr/local/bin (Intel),
# which a double-clicked .command window may not have on PATH yet.
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  for brew_bin in /opt/homebrew/bin /usr/local/bin; do
    [ -d "$brew_bin" ] && PATH="$brew_bin:$PATH"
  done
  export PATH
fi
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Node.js was not found. Install it from https://nodejs.org, or run the quickstart line from the guide, then start layerling again." >&2
  exit 1
fi
if [ -f scripts/check-node-version.mjs ]; then
  node scripts/check-node-version.mjs || exit 1
fi
# Another port: PORT=3100 scripts/start-layerling.sh
PORT="${PORT:-3000}"
URL="http://127.0.0.1:$PORT/"

open_browser() {
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1
  elif command -v open >/dev/null 2>&1; then
    open "$URL"
  else
    echo "Open $URL in your browser."
  fi
}

# Is layerling already running? A second server would share the build folder
# with the first and break it, and so would updating under a running server (#102).
# 0 = layerling answers on the port, 2 = something else holds it, 1 = it is free.
PORT="$PORT" node -e '
  const port = Number(process.env.PORT);
  fetch(`http://127.0.0.1:${port}/manifest.webmanifest`, { signal: AbortSignal.timeout(5000) })
    .then((response) => response.text())
    .then((text) => process.exit(text.includes("layerling") ? 0 : 2))
    .catch(() => {
      const socket = require("net").connect(port, "127.0.0.1");
      socket.on("connect", () => { socket.destroy(); process.exit(2); });
      socket.on("error", () => process.exit(1));
    });
'
case $? in
  0)
    echo "layerling is already running - opening it in the browser without a second server."
    echo "If a layerling tab is still open, you can simply keep using that one."
    open_browser
    exit 0
    ;;
  2)
    echo "Port $PORT is taken by another program, so layerling cannot start there."
    echo "Close that program, or start layerling on another port: PORT=3100 scripts/start-layerling.sh"
    exit 1
    ;;
esac

# The update can replace this very file while sh is still reading it, and sh
# would then go on at the same place in the new file (#110). So after an update
# the script starts afresh, from inside this if, which sh has read in full.
# A file named no-update.txt (or no-update) in this folder keeps the version as it is, as on Windows.
if [ -f no-update.txt ] || [ -f no-update ]; then
  echo "The file no-update is in this folder, so layerling is not updated. Delete it to get updates again."
elif [ -z "$LAYERLING_UPDATED" ] && [ -d .git ] && command -v git >/dev/null 2>&1; then
  # Only changed tracked files hold an update back. Files of your own in this
  # folder do not, and neither does package-lock.json: npm rewrites it when its
  # version differs from ours, so it is put back before updating.
  if [ -n "$(git status --porcelain --untracked-files=no | grep -v 'package-lock\.json$')" ]; then
    echo "These files were changed in this folder, so the update was skipped:"
    git status --short --untracked-files=no
    echo "To drop those changes and update anyway, run \"git stash\" in this folder and start layerling again."
  else
    git checkout -- package-lock.json 2>/dev/null
    echo "Checking for updates..."
    before=$(git rev-parse HEAD)
    oldver=$(node -p "require('./apps/web/src/lib/shownVersion.mjs').shownVersion(require('./package.json').version)" 2>/dev/null)
    pulled=
    git pull --ff-only --quiet && pulled=1
    if [ -z "$pulled" ]; then
      # A short gap in the network, right after the computer starts or wakes up, is
      # the usual reason: wait a moment and try once more before giving up.
      echo "The update could not be fetched - trying once more in 5 seconds..."
      sleep 5
      git pull --ff-only --quiet && pulled=1
    fi
    if [ -n "$pulled" ]; then
      # Say what the check found, so that a start without an update does not
      # look as if the check had been skipped.
      if [ "$before" != "$(git rev-parse HEAD)" ]; then
        newver=$(node -p "require('./apps/web/src/lib/shownVersion.mjs').shownVersion(require('./package.json').version)" 2>/dev/null)
        echo "layerling was updated from $oldver to $newver. Installing dependencies..."
        if ! npm install --no-save; then
          echo "The dependencies for the new version could not be installed - check your internet connection," >&2
          echo "then run \"npm install\" in this folder once and start layerling again." >&2
          exit 1
        fi
        LAYERLING_UPDATED=1 exec sh "$self"
      else
        echo "layerling is up to date - version $oldver."
      fi
    else
      echo "The update could not be fetched - check your internet connection. Continuing with the version that is already here."
    fi
  fi
fi

if [ ! -f node_modules/.package-lock.json ]; then
  echo "Installing dependencies..."
  if ! npm install --no-save; then
    echo "Dependencies could not be installed - check your internet connection," >&2
    echo "then run \"npm install\" in this folder once and start layerling again." >&2
    exit 1
  fi
fi

stop_mark=$(node -p 'require("path").join(require("os").tmpdir(), `layerling-start-${process.pid}-${Date.now()}.exit`).replace(/\\/g, "/")' 2>/dev/null || true)
[ -n "$stop_mark" ] && rm -f "$stop_mark"
(
  npm run dev -- -p "$PORT" &
  child=$!
  trap 'kill "$child" 2>/dev/null; wait "$child"; exit' INT TERM
  wait "$child"
  status=$?
  [ -n "$stop_mark" ] && printf '%s\n' "$status" > "$stop_mark"
  exit "$status"
) &
server=$!
trap '[ -n "$stop_mark" ] && rm -f "$stop_mark"; kill "$server" 2>/dev/null' INT TERM

echo "Waiting for the server to come up..."
PORT="$PORT" STOP_MARK="$stop_mark" node -e '
  const fs = require("fs");
  const net = require("net");
  const mark = process.env.STOP_MARK;
  let tries = 0;
  const attempt = () => {
    if (mark && fs.existsSync(mark)) process.exit(2);
    const socket = net.connect(Number(process.env.PORT), "127.0.0.1");
    socket.on("connect", () => { socket.destroy(); process.exit(0); });
    socket.on("error", () => {
      socket.destroy();
      if (mark && fs.existsSync(mark)) process.exit(2);
      if (++tries >= 90) process.exit(1);
      setTimeout(attempt, 1000);
    });
  };
  attempt();
'
wait_status=$?
if [ "$wait_status" -eq 0 ]; then
  open_browser
elif [ "$wait_status" -eq 2 ]; then
  echo "layerling stopped before it could start. Look at the messages above for errors." >&2
else
  echo "layerling did not start within 90 seconds. Look at the messages above for errors." >&2
fi

wait "$server"
server_status=$?
[ -n "$stop_mark" ] && rm -f "$stop_mark"
exit "$server_status"
