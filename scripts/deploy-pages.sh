#!/usr/bin/env bash
# Builds the static (offline-engine) version and publishes it to the gh-pages branch.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
ROUTE=src/app/api/analyze/route.ts
# Static hosting has no server: hide the AI route during this build only.
mv "$ROUTE" "$ROUTE.off"
trap 'mv "$ROOT/$ROUTE.off" "$ROOT/$ROUTE"' EXIT
rm -rf out
PAGES=1 npx next build
touch out/.nojekyll
cd out
git init -q -b gh-pages
git -c core.autocrlf=false add -A
git -c user.name="Dhakshin N" -c user.email="dhakshin.af10@gmail.com" commit -q -m "Deploy static build $(date -u +%Y-%m-%dT%H:%MZ)"
git push -f "https://github.com/Dhakshin16/briefready.git" gh-pages
rm -rf .git
