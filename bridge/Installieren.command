#!/bin/zsh
set -euo pipefail
umask 077

DIR="$(cd "$(dirname "$0")" && pwd)"
ARCH="$(uname -m)"
case "$ARCH" in
  arm64) SOURCE="$DIR/DaltonDashboardBridge-macos-arm64" ;;
  x86_64) SOURCE="$DIR/DaltonDashboardBridge-macos-x64" ;;
  *) echo "Nicht unterstützte Architektur: $ARCH"; exit 1 ;;
esac

if [[ ! -f "$SOURCE" ]]; then
  echo "Bridge-Datei fehlt: $SOURCE"
  exit 1
fi

printf "Einrichtungscode (leer lassen für Wiederaufnahme oder Update): "
read -r CODE

TARGET_DIR="$HOME/Library/Application Support/DaltonDashboardBridge"
TARGET="$TARGET_DIR/DaltonDashboardBridge"
PLIST="$HOME/Library/LaunchAgents/de.dalton.dashboard.bridge.plist"
UNINSTALL_SOURCE="$DIR/Deinstallieren.command"
UNINSTALL_TARGET="$HOME/Applications/Dalton Dashboard Bridge deinstallieren.command"
ENROLL_HELPER_SOURCE="$DIR/Einrichtungscode-erstellen.command"
ENROLL_HELPER_TARGET="$HOME/Applications/Dalton Dashboard Einrichtungscode erstellen.command"
mkdir -p "${TARGET_DIR:h}" "$HOME/Library/LaunchAgents" "$HOME/Applications"
LOCK="$TARGET_DIR.mutation.lock"
if ! (umask 077; mkdir "$LOCK"); then
  echo "Andere Geräteverwaltung aktiv oder unterbrochen."
  exit 1
fi
STAGED=""
PLIST_STAGE=""
STARTUP_RECEIPT=""
BACKUP=""
UPDATE_STARTED=0
SERVICE_CHANGED=0
BINARY_CHANGED=0
PLIST_CHANGED=0
PRIOR_REGISTERED=0
COMPLETED=0
KEEP_BACKUP=0
trap 'rm -f "$LOCK/owner"; rmdir "$LOCK"' EXIT
OWNER="$(uuidgen | tr -d '-')"
printf '%s\n' "$OWNER" > "$LOCK/owner"
if [[ -L "$TARGET_DIR" || ( -e "$TARGET_DIR" && ( ! -d "$TARGET_DIR" || ! -O "$TARGET_DIR" ) ) ]]; then
  echo "Der Bridge-Ordner muss dem aktuellen macOS-Benutzer gehören."
  exit 1
fi
(umask 077; mkdir -p "$TARGET_DIR")
zmodload zsh/stat
zstat -A target_mode +mode "$TARGET_DIR"
if (( target_mode[1] & 8#022 )); then
  echo "Der Bridge-Ordner darf für andere Benutzer nicht beschreibbar sein."
  exit 1
fi
chmod 700 "$TARGET_DIR"
STATE="$TARGET_DIR/config.json"
JOURNAL="$TARGET_DIR/pending-enrollment.json"
if [[ -L "$TARGET" || ( -e "$TARGET" && ! -f "$TARGET" ) ||
      -L "$STATE" || -L "$JOURNAL" ||
      ( -e "$STATE" && ! -f "$STATE" ) || ( -e "$JOURNAL" && ! -f "$JOURNAL" ) ]]; then
  echo "Bridge- und Konfigurationsdateien dürfen keine Verknüpfungen oder Sonderdateien sein."
  exit 1
fi
DOMAIN="gui/$(id -u)"
SERVICE="$DOMAIN/de.dalton.dashboard.bridge"
state_digest() { if [[ -f "$STATE" ]]; then shasum -a 256 < "$STATE"; fi; }

# Only an explicit missing service means absent. A missing login session or
# authorization error is an unknown state and must stop the replacement.
service_state() {
  if SERVICE_OUTPUT="$(LC_ALL=C launchctl print "$SERVICE" 2>&1)"; then
    return 0
  fi
  if [[ "$SERVICE_OUTPUT" == *"Could not find service"* && "$SERVICE_OUTPUT" != *"Could not find domain"* ]]; then
    return 1
  fi
  return 2
}

stop_service() {
  local attempt probe
  for attempt in {1..12}; do
    probe=0
    service_state || probe=$?
    if (( probe == 1 )); then return 0; fi
    if (( probe == 2 )); then return 1; fi
    # Resubmit sparingly while launchd drains the existing registration.
    if (( attempt == 1 || attempt == 5 || attempt == 9 )); then
      LC_ALL=C launchctl bootout "$SERVICE" >/dev/null 2>&1 || true
    fi
    sleep 0.25
  done
  probe=0
  service_state || probe=$?
  (( probe == 1 ))
}

start_service() {
  local attempt probe output
  for attempt in {1..6}; do
    probe=0
    service_state || probe=$?
    if (( probe != 1 )); then break; fi
    if output="$(LC_ALL=C launchctl bootstrap "$DOMAIN" "$PLIST" 2>&1)"; then return 0; fi
    probe=0
    service_state || probe=$?
    # Some launchd failures arrive after registration. Verify the process
    # without issuing a second bootstrap for an already registered service.
    if (( probe == 0 )); then return 0; fi
    if (( probe != 1 )); then break; fi
    if (( attempt < 6 )); then sleep "$attempt"; fi
  done
  [[ -z "${output:-}" ]] || print -ru2 -- "$output"
  echo "Der macOS-Hintergrunddienst ließ sich nicht registrieren."
  return 1
}

running_pid() {
  service_state || return 1
  local pid
  pid="$(printf '%s\n' "$SERVICE_OUTPUT" | awk '
    /^[[:space:]]*state = / && !seen { running=($3=="running"); seen=1 }
    /^[[:space:]]*pid = [0-9]+[[:space:]]*$/ && !pid { pid=$3 }
    END { if (running && pid>0) print pid }')"
  [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null || return 1
  print -r -- "$pid"
}

wait_running() {
  local require_receipt="$1" attempt pid last=""
  for attempt in {1..40}; do
    pid="$(running_pid)" || pid=""
    if [[ -n "$pid" && "$pid" == "$last" ]] &&
       [[ "$require_receipt" == 0 || ( -f "$STARTUP_RECEIPT" && "$(cat "$STARTUP_RECEIPT")" == ready ) ]]; then
      return 0
    fi
    last="$pid"
    sleep 0.25
  done
  return 1
}

restore_previous() {
  local current_digest
  [[ -n "$BACKUP" && -f "$BACKUP/bridge" && ! -e "$JOURNAL" && ! -L "$JOURNAL" ]] || return 1
  current_digest="$(state_digest)" || return 1
  [[ "$current_digest" == "$UNCHANGED_CONFIG" ]] || return 1
  if (( SERVICE_CHANGED && ! BINARY_CHANGED && PRIOR_REGISTERED )) && running_pid >/dev/null; then
    return 0
  fi
  if (( SERVICE_CHANGED )); then stop_service || return 1; fi
  if (( BINARY_CHANGED )); then
    cp -p "$BACKUP/bridge" "$BACKUP/restore-bridge" &&
      mv -f "$BACKUP/restore-bridge" "$TARGET" || return 1
  fi
  if (( PLIST_CHANGED )); then
    if [[ -f "$BACKUP/agent.plist" ]]; then
      PLIST_STAGE="$(mktemp "$PLIST.restore-XXXXXXXX")" &&
        cp -p "$BACKUP/agent.plist" "$PLIST_STAGE" &&
        mv -f "$PLIST_STAGE" "$PLIST" || return 1
    else
      rm -f "$PLIST" || return 1
    fi
  fi
  if (( SERVICE_CHANGED && PRIOR_REGISTERED )); then
    [[ -f "$PLIST" ]] && rm -f "$LOCK/startup-request" || return 1
    start_service && wait_running 0 || return 1
  fi
}

finish_install() {
  local exit_code="$1"
  trap - EXIT
  if (( UPDATE_STARTED && ! COMPLETED )); then
    KEEP_BACKUP=1
    if restore_previous; then
      KEEP_BACKUP=0
      echo "Die Aktualisierung ist fehlgeschlagen. Die bisherige Bridge wurde wiederhergestellt."
    else
      if (( SERVICE_CHANGED && PLIST_CHANGED )) && [[ -e "$JOURNAL" || -z "$BACKUP" ]]; then
        stop_service || echo "Der Status des neuen Hintergrunddienstes ist unklar."
      fi
      echo "Die Einrichtung ist noch nicht abgeschlossen. Kopplungsdaten und vorhandene Sicherungen bleiben erhalten."
      echo "Öffne den Installer erneut und lass den Einrichtungscode leer."
    fi
  fi
  [[ -z "$STAGED" ]] || rm -f "$STAGED"
  [[ -z "$PLIST_STAGE" ]] || rm -f "$PLIST_STAGE"
  [[ -z "$STARTUP_RECEIPT" ]] || rm -f "$STARTUP_RECEIPT"
  if [[ -n "$BACKUP" ]] && (( ! KEEP_BACKUP )); then rm -rf "$BACKUP"; fi
  rm -f "$LOCK/owner" "$LOCK/startup-request"
  rmdir "$LOCK"
  return "$exit_code"
}

trap 'finish_install "$?"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
STAGED="$(mktemp "$TARGET_DIR/.bridge-install-XXXXXXXX")"
cp "$SOURCE" "$STAGED"
chmod 700 "$STAGED"
xattr -d com.apple.quarantine "$STAGED" >/dev/null 2>&1 || true
xml_string() {
  printf '%s' "$1" | sed -e 's/\&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'
}
PLIST_STAGE="$(mktemp "$PLIST.install-XXXXXXXX")"
cat > "$PLIST_STAGE" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>de.dalton.dashboard.bridge</string>
  <key>ProgramArguments</key>
  <array>
    <string>$(xml_string "$TARGET")</string>
    <string>--watch</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>$(xml_string "$TARGET_DIR/bridge.log")</string>
  <key>StandardErrorPath</key><string>$(xml_string "$TARGET_DIR/bridge-error.log")</string>
</dict>
</plist>
EOF
if ! plutil -lint "$PLIST_STAGE"; then
  echo "Die Startdatei der Bridge ist ungültig."
  exit 1
fi
if [[ -L "$PLIST" || ( -e "$PLIST" && ( ! -f "$PLIST" || ! -O "$PLIST" ) ) ]]; then
  echo "Die vorhandene Startdatei ist kein regulärer lokaler Benutzerpfad."
  exit 1
fi
prior=0
service_state || prior=$?
if (( prior == 2 )); then
  echo "Der Zustand des macOS-Hintergrunddienstes ließ sich nicht prüfen. Starte die Einrichtung aus deiner angemeldeten macOS-Sitzung."
  exit 1
fi
if (( prior == 0 )); then
  PRIOR_REGISTERED=1
  if [[ ! -x "$TARGET" || ! -f "$PLIST" ]]; then
    echo "Die bisherige Programm- oder Startdatei fehlt. Der laufende Dienst wurde nicht verändert."
    exit 1
  fi
fi
UNCHANGED_CONFIG="$(state_digest)"
if [[ -f "$TARGET" && ! -e "$JOURNAL" ]]; then
  BACKUP="$(mktemp -d "$TARGET_DIR/.bridge-previous-XXXXXXXX")"
  cp -p "$TARGET" "$BACKUP/bridge"
  if [[ -f "$PLIST" ]]; then cp -p "$PLIST" "$BACKUP/agent.plist"; fi
fi
UPDATE_STARTED=1
if [[ -n "$CODE" ]]; then SETUP=(--enroll "$CODE"); else SETUP=(--resume-enrollment); fi
SETUP_FAILED=0
if ! DALTON_BRIDGE_INSTALL_LOCK="$OWNER" DALTON_BRIDGE_KEEP_ENROLLMENT=1 "$STAGED" "${SETUP[@]}"; then
  echo "Die Gerätekopplung konnte nicht bestätigt werden."
  if [[ ! -e "$JOURNAL" ]]; then exit 1; fi
  # The journal can reflect a server-side change. Keep a journal-aware
  # executable and uninstaller available for resumption or revocation.
  SETUP_FAILED=1
fi

if (( PRIOR_REGISTERED )); then
  # Mark the attempt before bootout, including an interrupted request.
  SERVICE_CHANGED=1
  if ! stop_service; then
    echo "Der bisherige Hintergrunddienst konnte nicht sicher beendet werden."
    exit 1
  fi
fi
BINARY_CHANGED=1
mv -f "$STAGED" "$TARGET"
if [[ -f "$UNINSTALL_SOURCE" ]]; then
  cp "$UNINSTALL_SOURCE" "$UNINSTALL_TARGET"
  chmod 700 "$UNINSTALL_TARGET"
  xattr -d com.apple.quarantine "$UNINSTALL_TARGET" >/dev/null 2>&1 || true
fi
if (( SETUP_FAILED )); then exit 1; fi
PLIST_CHANGED=1
mv -f "$PLIST_STAGE" "$PLIST"
STARTUP_RECEIPT="$TARGET_DIR/.startup-$OWNER"
printf '%s\n' "$OWNER" > "$LOCK/startup-request"
SERVICE_CHANGED=1
if ! start_service || ! wait_running 1; then
  echo "Die Bridge konnte ihren Start als laufender Prozess nicht bestätigen."
  exit 1
fi
if ! DALTON_BRIDGE_INSTALL_LOCK="$OWNER" "$TARGET" --finish-install; then
  echo "Die Bridge läuft, aber die Einrichtung konnte noch nicht abgeschlossen werden."
  exit 1
fi
COMPLETED=1

if grep -q '"characterSlug": "cole-dalton"' "$STATE" 2>/dev/null && [[ -f "$ENROLL_HELPER_SOURCE" ]]; then
  if cp "$ENROLL_HELPER_SOURCE" "$ENROLL_HELPER_TARGET" && chmod 700 "$ENROLL_HELPER_TARGET"; then
    xattr -d com.apple.quarantine "$ENROLL_HELPER_TARGET" >/dev/null 2>&1 || true
  else
    echo "Der Helfer für weitere Einrichtungscodes konnte nicht aktualisiert werden."
  fi
else
  rm -f "$ENROLL_HELPER_TARGET" || true
fi

echo ""
echo "Dalton Dashboard Bridge ist eingerichtet."
echo "Sie startet künftig automatisch im Hintergrund."
echo "Deinstallation: ~/Applications/Dalton Dashboard Bridge deinstallieren.command"
if [[ -f "$ENROLL_HELPER_TARGET" ]]; then
  echo "Peer-Einrichtung: ~/Applications/Dalton Dashboard Einrichtungscode erstellen.command"
fi
