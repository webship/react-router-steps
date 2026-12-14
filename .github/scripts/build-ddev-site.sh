#!/usr/bin/env bash
# Builds the app the suite runs against, in a DDEV project of type generic: the
# app in site/, its packages installed in the web container (Node.js 24), built
# for production (`react-router build`) and served (`react-router-serve`) by the
# web container as a daemon, at https://<PROJECT_NAME>.ddev.site.
#
#   address-book  the app of the official address book tutorial (framework
#                 mode), made with create-react-router from the tutorial's own
#                 starter at the tag of the release, then finished as the
#                 tutorial finishes it (site/address-book/), with the login and
#                 logout of the sessions guide and the checks of the form
#                 validation guide, and three contacts of the pack's own.
#   default       the app create-react-router makes with its default template.
#
# The project folder holds the app in site/ and nothing else of it, so a test
# project (cucumber.js, package.json, tests/) can live at the top without
# touching the app's own package.json.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME      the DDEV project name                          (default reactroutersteps)
#   SITE_DIR          the project folder                             (default a new temporary folder)
#   APP               address-book or default                        (default address-book)
#   RR_VERSION        the release the app runs on                    (default 8.5.4)
#   TEMPLATES_REF     the commit of the official templates repository, for APP=default
#   SERVER_MODE       production (react-router build, then react-router-serve)
#                     or development (react-router dev)              (default production)
#   ACCOUNT_PASSWORD  the password of the accounts below             (default dD.123123ddd)
#   MEMORY_LIMIT      the memory cap of the web container           (default 1536m)
#   ACCOUNTS_ONLY     1: build nothing; write the accounts below again
#   SERVE_ONLY        1: build nothing; serve the app in SITE_DIR in SERVER_MODE
#                     (production builds it again first)
#   COUNTS_ONLY       1: build nothing; print the contacts the app holds, one
#                     line each (a run must leave them as it found them)
#
# The accounts are configuration: this script writes them (accounts.json in the
# app, scrypt hashes) and cucumber.js names them; the features never create or
# delete accounts. Both have the same rights: the app has no roles.
#   administrator  Administrator
#   editor         Editor
#
# The app keeps its contacts in memory, as the tutorial's does: a restart of
# the server gives back the tutorial's contacts and the pack's own three,
# "Ivy Example", "Oak Example" (a favorite) and "Elm Example".
#
# Nothing is installed that the app does not bring: no hosted service, no
# account at any vendor, no telemetry.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-reactroutersteps}"
APP="${APP:-address-book}"
RR_VERSION="${RR_VERSION:-8.5.4}"
TEMPLATES_REF="${TEMPLATES_REF:-795197e2aa43a6ea6165d35e3a892cc41d1c2bf2}"
SERVER_MODE="${SERVER_MODE:-production}"
ACCOUNT_PASSWORD="${ACCOUNT_PASSWORD:-dD.123123ddd}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1536m}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
HOST="${PROJECT_NAME}.ddev.site"
SITE_URL="https://${HOST}"
APP_DIR=/var/www/html/site

case "$APP" in
  address-book|default) ;;
  *) echo "APP is address-book or default, not \"$APP\"." >&2; exit 1 ;;
esac
case "$SERVER_MODE" in
  production|development) ;;
  *) echo "SERVER_MODE is production or development, not \"$SERVER_MODE\"." >&2; exit 1 ;;
esac

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command in the app's folder in the web container, with stdin closed (an open
# stdin pipe keeps some tools waiting for input when this runs in the background).
in_app() {
  ddev exec -d "$APP_DIR" "$@" </dev/null
}

# The accounts (see the header), written by site/accounts.cjs of this repository.
write_accounts() {
  [ "$APP" = "address-book" ] || [ -f "$SITE_DIR/site/app/sessions.server.ts" ] || return 0
  cp "$REPO_DIR/site/accounts.cjs" "$SITE_DIR/site/.webship-accounts.cjs"
  local status=0
  in_app "ACCOUNT_PASSWORD='$ACCOUNT_PASSWORD' node .webship-accounts.cjs add '[{\"username\":\"administrator\",\"name\":\"Administrator\"},{\"username\":\"editor\",\"name\":\"Editor\"}]'" || status=$?
  rm -f "$SITE_DIR/site/.webship-accounts.cjs"
  return $status
}

# Wait until the app's server answers on its own port in the web container.
wait_for_server() {
  local attempt
  for attempt in $(seq 1 90); do
    if ddev exec "curl -fsS -o /dev/null http://127.0.0.1:3000/" </dev/null >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "The app's server did not answer; its last lines:" >&2
  docker logs --tail 40 "ddev-${PROJECT_NAME}-web" 2>&1 | tail -40 >&2 || true
  return 1
}

# Stop the app's server and wait until port 3000 is free.
stop_server() {
  ddev exec "supervisorctl stop webextradaemons:reactrouter" </dev/null >/dev/null 2>&1 || true
  ddev exec 'for i in $(seq 1 20); do fuser 3000/tcp >/dev/null 2>&1 || exit 0; sleep 1; done; fuser -k -TERM 3000/tcp >/dev/null 2>&1; sleep 2; fuser -k -KILL 3000/tcp >/dev/null 2>&1; exit 0' </dev/null || true
}

# Serve the app the way SERVER_MODE says: the production build (built again
# first) or the development server. A restart gives back the contacts of the
# build (the app keeps them in memory).
serve() {
  stop_server
  echo "$SERVER_MODE" > "$SITE_DIR/.ddev/reactrouter-mode"
  if [ "$SERVER_MODE" = "production" ]; then
    echo "Building the app for production (react-router build)."
    in_app "NODE_ENV=production node_modules/.bin/react-router build"
  fi
  ddev exec "supervisorctl start webextradaemons:reactrouter" </dev/null
  wait_for_server
}

# The contacts the app holds, one line each: its id, its name and a star for a
# favorite, read from the links of the sidebar.
counts() {
  ddev exec "curl -fsS http://127.0.0.1:3000/" </dev/null | python3 -c '
import re, sys
html = sys.stdin.read()
nav = html.split("<nav>", 1)[1].split("</nav>", 1)[0] if "<nav>" in html else ""
for href, inner in re.findall(r"<a[^>]*href=\"/contacts/([^\"]+)\"[^>]*>(.*?)</a>", nav):
    print(href, re.sub(r"<[^>]+>|<!-- -->", "", inner).replace("&#x27;", "'"'"'").strip())
'
}

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then
  write_accounts
  exit 0
fi
if [ "${SERVE_ONLY:-}" = "1" ]; then
  serve
  echo "Serving $APP ($SERVER_MODE) at $SITE_URL"
  exit 0
fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then
  counts
  exit 0
fi

# A project of this name somewhere else is somebody else's: never touch it.
if ddev describe "$PROJECT_NAME" -j </dev/null >/dev/null 2>&1; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j </dev/null 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

# A generic project with no database: the web container runs no web server of
# its own; the router sends ports 80 and 443 of the project's address to the
# app's server.
ddev config --project-type=generic --webserver-type=generic --docroot="" --project-name="$PROJECT_NAME" \
  --nodejs-version=24 --omit-containers=db </dev/null

# The app's server: the production build, or the development server when
# .ddev/reactrouter-mode says so. It waits for the build rather than fail.
cat > .ddev/reactrouter-serve.sh <<'SERVEEOF'
#!/usr/bin/env bash
# Serves the app on port 3000: its production build (react-router-serve), or the development
# server (react-router dev) when .ddev/reactrouter-mode says "development". Run by the web
# container's supervisor.
cd /var/www/html/site 2>/dev/null || { sleep 5; exit 1; }
mode="$(cat /var/www/html/.ddev/reactrouter-mode 2>/dev/null || echo production)"
if [ ! -x node_modules/.bin/react-router ]; then sleep 5; exit 1; fi
if [ "$mode" = "development" ]; then
  exec node_modules/.bin/react-router dev --host 0.0.0.0 --port 3000 --strictPort
fi
if [ ! -f build/server/index.js ]; then sleep 5; exit 1; fi
export NODE_ENV=production PORT=3000
exec node_modules/.bin/react-router-serve ./build/server/index.js
SERVEEOF
chmod +x .ddev/reactrouter-serve.sh
echo production > .ddev/reactrouter-mode

cat > .ddev/config.reactrouter.yaml <<YAMLEOF
# The app in this project. The web container serves no files of its own: the router sends ports
# 80 and 443 of the project's address to the app's server on port 3000, which the web container
# runs as a daemon (.ddev/reactrouter-serve.sh). The development server accepts the project's
# address as its host (__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS), and the app's form actions accept
# the browser's https:// origin although the router hands the app http:// (ALLOWED_ACTION_ORIGINS,
# read by the app's react-router.config.ts at build time).
web_environment:
  - __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=.ddev.site
  - ALLOWED_ACTION_ORIGINS=${HOST}
web_extra_exposed_ports:
  - name: reactrouter
    container_port: 3000
    http_port: 80
    https_port: 443
web_extra_daemons:
  - name: reactrouter
    command: "bash /var/www/html/.ddev/reactrouter-serve.sh"
    directory: /var/www/html
YAMLEOF

# A memory cap, so a build on a shared machine never takes more than its share.
cat > .ddev/docker-compose.memory.yaml <<YAMLEOF
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
YAMLEOF

ddev start -y </dev/null

# The app, in site/.
rm -rf "$SITE_DIR/site"
case "$APP" in
  address-book)
    # The tutorial's own starter at the tag of the release, then the files of
    # the finished tutorial (site/address-book/ of this repository).
    ddev exec -d /var/www/html "npx -y create-react-router@${RR_VERSION} site --template 'https://github.com/remix-run/react-router/tree/react-router@${RR_VERSION}/tutorials/address-book' --no-install --no-git-init --no-agent-skills --yes" </dev/null
    cp -R "$REPO_DIR/site/address-book/." "$SITE_DIR/site/"
    cat "$REPO_DIR/site/test-contacts.ts" >> "$SITE_DIR/site/app/data.ts"
    cp "$REPO_DIR/site/avatar.svg" "$SITE_DIR/site/public/avatar.svg"
    ;;
  default)
    ddev exec -d /var/www/html "npx -y create-react-router@${RR_VERSION} site --template 'https://github.com/remix-run/react-router-templates/tree/${TEMPLATES_REF}/default' --no-install --no-git-init --no-agent-skills --yes" </dev/null
    ;;
esac
in_app "npm install --no-audit --no-fund"

# The development server's live reload connects through the project's address
# (port 443 of the router), not to port 3000.
python3 - "$SITE_DIR/site/vite.config.ts" <<'PYEOF'
import re, sys
path = sys.argv[1]
src = open(path).read()
if 'clientPort' not in src:
    line = "  // The development server answers at the project's address (port 443 of the router).\n  server: { hmr: { clientPort: 443 } },\n"
    m = re.search(r'defineConfig\(\{\s*\n', src)
    if not m:
        sys.exit('vite.config.ts has no config object this can add the server settings to.')
    open(path, 'w').write(src[:m.end()] + line + src[m.end():])
PYEOF

write_accounts
serve

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
RELEASE="$(in_app "node -p \"require('react-router/package.json').version\"" 2>/dev/null | tr -d '\r' || true)"
echo "Built the ${APP} app on ${RELEASE:-the release} (${SERVER_MODE}) at $SITE_URL"
