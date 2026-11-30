#!/bin/zsh
set -eu

TARGET_DIR="$HOME/Library/Application Support/DaltonDashboardBridge"
TARGET="$TARGET_DIR/DaltonDashboardBridge"
PLIST="$HOME/Library/LaunchAgents/de.dalton.dashboard.bridge.plist"
INSTALLED_UNINSTALL="$HOME/Applications/Dalton Dashboard Bridge deinstallieren.command"
INSTALLED_ENROLL_HELPER="$HOME/Applications/Dalton Dashboard Einrichtungscode erstellen.command"

echo "Dalton Dashboard Bridge deinstallieren"
echo ""

LOCK="$TARGET_DIR.mutation.lock"
mkdir -p "${TARGET_DIR:h}"
if ! (umask 077; mkdir "$LOCK"); then
  echo "Andere Geräteverwaltung aktiv oder unterbrochen."
  exit 1
fi
trap 'rm -f "$LOCK/owner"; rmdir "$LOCK"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
OWNER="$(uuidgen | tr -d '-')"
printf '%s\n' "$OWNER" > "$LOCK/owner"

if [[ -L "$TARGET_DIR" || ( -e "$TARGET_DIR" && ( ! -d "$TARGET_DIR" || ! -O "$TARGET_DIR" ) ) ||
      -L "$TARGET" || ( -e "$TARGET" && ! -f "$TARGET" ) ]]; then
  echo "Der Bridge-Ordner und die Bridge-Datei müssen reguläre lokale Pfade sein."
  exit 1
fi
if [[ -d "$TARGET_DIR" ]]; then
  zmodload zsh/stat
  zstat -A target_mode +mode "$TARGET_DIR"
  if (( target_mode[1] & 8#022 )); then
    echo "Der Bridge-Ordner darf für andere Benutzer nicht beschreibbar sein."
    exit 1
  fi
fi

if [[ ! -x "$TARGET" && ( -e "$TARGET_DIR/config.json" || -L "$TARGET_DIR/config.json" ||
      -e "$TARGET_DIR/pending-enrollment.json" || -L "$TARGET_DIR/pending-enrollment.json" ) ]]; then
  echo "Bridge-Datei fehlt. Die Kopplung bleibt bis zum bestätigten Widerruf erhalten."
  exit 1
fi
if [[ -x "$TARGET" ]]; then
  echo "Gerätezugang wird widerrufen …"
  if ! DALTON_BRIDGE_INSTALL_LOCK="$OWNER" "$TARGET" --revoke-device; then
    echo ""
    echo "Deinstallation abgebrochen: Der Gerätezugang konnte nicht sicher widerrufen werden."
    echo "Bitte Internetverbindung prüfen und erneut versuchen."
    read -r "?Enter zum Schließen …"
    exit 1
  fi
fi

SERVICE="gui/$(id -u)/de.dalton.dashboard.bridge"
if [[ -e "$PLIST" || -d "$TARGET_DIR" ]] && ! launchctl bootout "$SERVICE" >/dev/null 2>&1; then
  if STATUS="$(LC_ALL=C launchctl print "$SERVICE" 2>&1)" || [[ "$STATUS" != *"Could not find service"* ]]; then
    echo "Autostart konnte nicht sicher beendet werden. Bitte Deinstallation erneut ausführen."
    exit 1
  fi
fi
rm -f "$PLIST"
rm -rf "$TARGET_DIR"
rm -f "$INSTALLED_UNINSTALL"
rm -f "$INSTALLED_ENROLL_HELPER"

echo ""
echo "Dalton Dashboard Bridge wurde vollständig entfernt."
echo "Das WoW-AddOn selbst wurde nicht verändert."
read -r "?Enter zum Schließen …" || true
