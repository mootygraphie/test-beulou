#!/usr/bin/env bash
# Met Beulou Test en ligne sur https://beulou-test.web.app, puis branche la mise en ligne
# automatique depuis GitHub. À lancer une fois dans Google Cloud Shell : bash installer.sh
# On peut le relancer sans risque. Il ne touche ni aux soirées, ni aux règles Firestore.
set -euo pipefail
cd "$(dirname "$0")"
PROJECT=beulou-test SITE=beulou-test REPO=mootygraphie/test-beulou
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
fb() { npx --yes firebase-tools@16.0.1 "$@" --project "$PROJECT"; }

say "1/4 Projet Firebase"
gcloud projects describe "$PROJECT" --format 'value(projectId)' || {
  echo "Ce compte Google n'a pas accès au projet $PROJECT. Ouvre Cloud Shell avec le compte de ta console Firebase, puis relance."; exit 1; }
gcloud services enable firebasehosting.googleapis.com identitytoolkit.googleapis.com iam.googleapis.com --project "$PROJECT" --quiet

say "2/4 Mise en ligne"
fb hosting:sites:get "$SITE" >/dev/null 2>&1 || fb hosting:sites:create "$SITE" --non-interactive || {
  echo "Impossible de réserver $SITE.web.app (message ci-dessus). Copie ce message à Claude."; exit 1; }
fb deploy --only hosting --non-interactive

say "3/4 Connexion Google"
# La connexion Google n'accepte que les adresses déclarées : on ajoute la nouvelle, on garde les autres
authorize() {
  local url="https://identitytoolkit.googleapis.com/admin/v2/projects/$PROJECT/config" tok cur body
  tok=$(gcloud auth print-access-token) || return 1
  cur=$(curl -sf -H "Authorization: Bearer $tok" -H "x-goog-user-project: $PROJECT" "$url") || return 1
  body=$(SITE="$SITE" node -e '
    const d = JSON.parse(require("fs").readFileSync(0, "utf8")).authorizedDomains;
    if (!Array.isArray(d)) process.exit(1);
    console.log(JSON.stringify({ authorizedDomains: [...new Set([...d, process.env.SITE + ".web.app"])] }));' <<<"$cur") || return 1
  curl -sf -X PATCH -H "Authorization: Bearer $tok" -H "x-goog-user-project: $PROJECT" -H "Content-Type: application/json" \
    -d "$body" "$url?updateMask=authorizedDomains" >/dev/null
}
if authorize; then echo "OK"
else echo "À vérifier à la main : https://console.firebase.google.com/project/$PROJECT/authentication/settings puis Domaines autorisés, ajoute $SITE.web.app"; fi

say "4/4 Mise en ligne automatique depuis GitHub"
gh auth status >/dev/null 2>&1 || gh auth login --hostname github.com --git-protocol https --web || true
SA="github-deploy@$PROJECT.iam.gserviceaccount.com"; KEY=$(mktemp); trap 'rm -f "$KEY"' EXIT
grant() {
  local r
  for r in firebasehosting.admin run.viewer serviceusage.apiKeysViewer; do
    gcloud projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:$SA" --role "roles/$r" --condition=None --quiet >/dev/null || return 1
  done
}
if gh auth status >/dev/null 2>&1 &&
  { gcloud iam service-accounts describe "$SA" --project "$PROJECT" >/dev/null 2>&1 ||
    { gcloud iam service-accounts create github-deploy --project "$PROJECT" --quiet && sleep 15; }; } &&
  grant &&
  gcloud iam service-accounts keys create "$KEY" --iam-account "$SA" --project "$PROJECT" --quiet &&
  gh secret set FIREBASE_SERVICE_ACCOUNT --repo "$REPO" < "$KEY"
then echo "OK : chaque modification sera mise en ligne toute seule."
else echo "Non activé. L'appli est en ligne quand même : relance ce script pour réessayer."; fi

say "Terminé. Ton appli : https://$SITE.web.app"
