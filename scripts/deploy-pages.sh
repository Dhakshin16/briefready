#!/usr/bin/env bash
# Builds the static (offline-engine) version and publishes it to the gh-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
TMP=$(mktemp -d)
mv src/app/api "$TMP/api"
trap 'mv "$TMP/api" "$ROOT/src/app/api"' EXIT
rm -rf out
PAGES=1 npx next build
touch out/.nojekyll
cd out
git init -q -b gh-pages
git -c core.autocrlf=false add -A
git -c user.name="Dhakshin N" -c user.email="dhakshin.af10@gmail.com" commit -q -m "Deploy static build $(date -u +%Y-%m-%dT%H:%MZ)"
git push -f "https://github.com/Dhakshin16/briefready.git" gh-pages
rm -rf .git
