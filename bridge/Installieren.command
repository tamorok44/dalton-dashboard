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
PREVIOUS=""
PLIST_STAGE=""
STARTUP_RECEIPT=""
KEEP_PREVIOUS=0
trap 'if [[ -n "$STAGED" ]]; then rm -f "$STAGED"; fi; rm -f "$LOCK/owner" "$LOCK/startup-request"; if [[ -n "$PLIST_STAGE" ]]; then rm -f "$PLIST_STAGE"; fi; if [[ "$KEEP_PREVIOUS" == 0 && -n "$PREVIOUS" ]]; then rm -f "$PREVIOUS"; fi; if [[ -n "$STARTUP_RECEIPT" ]]; then rm -f "$STARTUP_RECEIPT"; fi; rmdir "$LOCK"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
OWNER="$(uuidgen | tr -d '-')"
PREVIOUS="$TARGET_DIR/.bridge-previous-$OWNER"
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
STAGED="$(mktemp "$TARGET_DIR/.bridge-install-XXXXXXXX")"
cp "$SOURCE" "$STAGED"
chmod 700 "$STAGED"
xattr -d com.apple.quarantine "$STAGED" >/dev/null 2>&1 || true
state_digest() { if [[ -e "$STATE" ]]; then shasum -a 256 < "$STATE"; fi; }
UNCHANGED_CONFIG="$(state_digest)"
if [[ -f "$TARGET" && ! -e "$JOURNAL" ]]; then cp -p "$TARGET" "$PREVIOUS"; fi
mv -f "$STAGED" "$TARGET"
if [[ -f "$UNINSTALL_SOURCE" ]]; then
  cp "$UNINSTALL_SOURCE" "$UNINSTALL_TARGET"
  chmod 700 "$UNINSTALL_TARGET"
fi
xattr -d com.apple.quarantine "$UNINSTALL_TARGET" >/dev/null 2>&1 || true
if [[ -n "$CODE" ]]; then SETUP=(--enroll "$CODE"); else SETUP=(--resume-enrollment); fi
if ! DALTON_BRIDGE_INSTALL_LOCK="$OWNER" DALTON_BRIDGE_KEEP_ENROLLMENT=1 "$TARGET" "${SETUP[@]}"; then
  if [[ -f "$PREVIOUS" && ! -e "$JOURNAL" && "$(state_digest)" == "$UNCHANGED_CONFIG" ]]; then
    KEEP_PREVIOUS=1
    if mv -f "$PREVIOUS" "$TARGET"; then
      KEEP_PREVIOUS=0
    else
      echo "Die bisherige Bridge konnte nicht wiederhergestellt werden. Ihre Sicherung bleibt im Bridge-Ordner erhalten."
    fi
  fi
  exit 1
fi

if grep -q '"characterSlug": "cole-dalton"' "$TARGET_DIR/config.json" 2>/dev/null && [[ -f "$ENROLL_HELPER_SOURCE" ]]; then
  cp "$ENROLL_HELPER_SOURCE" "$ENROLL_HELPER_TARGET"
  chmod 700 "$ENROLL_HELPER_TARGET"
  xattr -d com.apple.quarantine "$ENROLL_HELPER_TARGET" >/dev/null 2>&1 || true
else
  rm -f "$ENROLL_HELPER_TARGET"
fi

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
plutil -lint "$PLIST_STAGE"
DOMAIN="gui/$(id -u)"
SERVICE="$DOMAIN/de.dalton.dashboard.bridge"
if ! launchctl bootout "$SERVICE" >/dev/null 2>&1; then
  if STATUS="$(LC_ALL=C launchctl print "$SERVICE" 2>&1)" || [[ "$STATUS" != *"Could not find service"* ]]; then
    echo "Der bisherige Autostart konnte nicht sicher beendet werden."
    exit 1
  fi
fi
mv -f "$PLIST_STAGE" "$PLIST"
STARTUP_RECEIPT="$TARGET_DIR/.startup-$OWNER"
printf '%s\n' "$OWNER" > "$LOCK/startup-request"
launchctl bootstrap "$DOMAIN" "$PLIST"
for attempt in {1..100}; do
  if [[ -f "$STARTUP_RECEIPT" && "$(cat "$STARTUP_RECEIPT")" == ready ]]; then break; fi
  if [[ "$attempt" == 100 ]]; then
    echo "Die Bridge hat ihren Start nicht bestätigt. Bitte die Einrichtung erneut ausführen."
    exit 1
  fi
  sleep 0.1
done
DALTON_BRIDGE_INSTALL_LOCK="$OWNER" "$TARGET" --finish-install

echo ""
echo "Dalton Dashboard Bridge ist eingerichtet."
echo "Sie startet künftig automatisch im Hintergrund."
echo "Deinstallation: ~/Applications/Dalton Dashboard Bridge deinstallieren.command"
if [[ -f "$ENROLL_HELPER_TARGET" ]]; then
  echo "Peer-Einrichtung: ~/Applications/Dalton Dashboard Einrichtungscode erstellen.command"
fi
