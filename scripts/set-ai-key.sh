#!/usr/bin/env bash
# Saves the Cerebras key for the Manuels "Aide" button in .env.local
# (ignored by git). Usage: npm run set-ai-key
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=".env.local"
VAR="EXPO_PUBLIC_CEREBRAS_KEY"

printf "Colle ta clé Cerebras (csk-...) puis Entrée. Elle ne s'affiche pas :\n> "
read -rs KEY
echo
KEY="$(printf '%s' "$KEY" | tr -d '[:space:]')"

if [[ -z "$KEY" ]]; then
  echo "Aucune clé saisie, rien n'a changé."; exit 1
fi
if [[ "$KEY" != csk-* ]]; then
  echo "Une clé Cerebras commence par csk-. Rien n'a changé."; exit 1
fi

# Check the key against Cerebras before saving it.
CODE="$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $KEY" https://api.cerebras.ai/v1/models)" || true
CODE="${CODE:-000}"
case "$CODE" in
  200) echo "Clé valide." ;;
  401|403) echo "Cerebras refuse cette clé. Crées-en une nouvelle sur cloud.cerebras.ai. Rien n'a changé."; exit 1 ;;
  *) echo "Vérification impossible (réseau, code $CODE). La clé est enregistrée quand même." ;;
esac

# Replace the line if it exists, else add it; keep the rest of the file.
touch "$ENV_FILE"
chmod 600 "$ENV_FILE"
grep -v "^$VAR=" "$ENV_FILE" > "$ENV_FILE.tmp" || true
printf '%s=%s\n' "$VAR" "$KEY" >> "$ENV_FILE.tmp"
mv "$ENV_FILE.tmp" "$ENV_FILE"
chmod 600 "$ENV_FILE"

if git check-ignore -q "$ENV_FILE" 2>/dev/null; then
  echo "Enregistrée dans $ENV_FILE (ignoré par git, jamais envoyé sur GitHub)."
else
  echo "Attention : $ENV_FILE n'est pas ignoré par git. Ne le commit pas."
fi
echo "Relance l'app (npx expo start -c, ou rebuild dans Xcode) pour qu'elle prenne la clé."
