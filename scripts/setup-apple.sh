#!/usr/bin/env bash
# Prepares a personal build signed with YOUR Apple account (iPhone + Apple Watch).
# Finds your Apple team in the keychain and writes APPLE_TEAM_ID and
# EXPO_PUBLIC_APP_ID to .env.local (ignored by git). Usage: npm run setup-apple
set -euo pipefail
cd "$(dirname "$0")/.."
ENV_FILE=".env.local"

TMP="$(mktemp -d)"
security find-certificate -a -c "Apple Development" -p > "$TMP/all.pem" 2>/dev/null || true
awk -v d="$TMP" '/BEGIN CERTIFICATE/{n++} n{print > (d "/c" n ".pem")}' "$TMP/all.pem"
# The team id is the OU of the certificate subject.
TEAMS="$(for f in "$TMP"/c*.pem; do [ -e "$f" ] && openssl x509 -noout -subject -in "$f" 2>/dev/null; done \
  | sed -n 's/.*OU *= *\([A-Z0-9]\{10\}\).*/\1/p' | sort -u || true)"
rm -rf "$TMP"

if [[ -z "$TEAMS" ]]; then
  cat <<'MSG'
Aucun compte Apple trouvé sur ce Mac.
1. Ouvre Xcode › Réglages (Cmd+,) › Comptes, clique sur + et connecte ton identifiant Apple.
2. Sélectionne ton compte › Gérer les certificats… › + › Apple Development.
3. Relance : npm run setup-apple
MSG
  exit 1
fi

TEAM="$(echo "$TEAMS" | head -1)"
if [[ "$(echo "$TEAMS" | wc -l | tr -d ' ')" -gt 1 ]]; then
  echo "Plusieurs équipes trouvées :"; echo "$TEAMS" | nl
  read -rp "Numéro de l'équipe à utiliser [1] : " N
  TEAM="$(echo "$TEAMS" | sed -n "${N:-1}p")"
fi

APP_ID="xyz.papillon.t$(echo "$TEAM" | tr '[:upper:]' '[:lower:]')"

touch "$ENV_FILE"; chmod 600 "$ENV_FILE"
grep -vE '^(APPLE_TEAM_ID|EXPO_PUBLIC_APP_ID)=' "$ENV_FILE" > "$ENV_FILE.tmp" || true
printf 'APPLE_TEAM_ID=%s\nEXPO_PUBLIC_APP_ID=%s\n' "$TEAM" "$APP_ID" >> "$ENV_FILE.tmp"
mv "$ENV_FILE.tmp" "$ENV_FILE"; chmod 600 "$ENV_FILE"

echo "Équipe Apple : $TEAM"
echo "Identifiant de l'app : $APP_ID (montre : $APP_ID.watchkitapp)"
echo "Enregistré dans $ENV_FILE."
echo "Ensuite : npx expo prebuild --platform ios --clean && npx expo run:ios --device"
