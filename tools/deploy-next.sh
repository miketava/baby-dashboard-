#!/usr/bin/env sh
# Build the current branch as the STAGING copy and put it in a clone of baby-dashboard-next (the staging site on GitHub Pages).
#   sh tools/deploy-next.sh ../baby-dashboard-next     then commit + push in that folder.
# The test copy gets its own app name and offline cache, so it installs as a second Home Screen app and never
# touches the cache of the main app (both live on miketava.github.io).
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; NEXT="${1:-$ROOT/../baby-dashboard-next}"
node "$ROOT/tools/build.js"
# Icons get their own file names (n2-…) so no cache (browser, service worker, Android) can hand back the plain moon.
cp "$ROOT/index.html" "$NEXT/"
for f in icon-192 icon-512 icon-maskable apple-touch-icon; do cp "$ROOT/next-icons/$f.png" "$NEXT/n2-$f.png"; done   # moon with a “2” badge (tools/make-next-icons.py)
rm -f "$NEXT"/icon-*.png "$NEXT/apple-touch-icon.png"
sed -i -e 's/href="apple-touch-icon.png"/href="n2-apple-touch-icon.png"/' -e 's/^const NEXT_BUILD = false;/const NEXT_BUILD = true;/' \
  -e "s#<text y='.9em' font-size='80'>🌙</text></svg>#<text y='.9em' font-size='80'>🌙</text><circle cx='74' cy='74' r='24' fill='%236366f1'/><text x='74' y='84' font-size='30' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>2</text></svg>#" "$NEXT/index.html"
grep -q '^const NEXT_BUILD = true;' "$NEXT/index.html" || { echo 'deploy-next: could not switch the copy to staging storage' >&2; exit 1; }
NAME="$(sed -n "s/^const APP_NAME = '\([^']*\)';/\1/p" "$ROOT/src/core/version.js")"
sed -i "s#<title>$NAME</title>#<title>$NAME Next</title>#" "$NEXT/index.html"
sed -e "s/const CACHE = '[a-z-]*v[0-9]*';/const CACHE = 'cribsheets-next-v3';/" -e "s/'icon-192.png'/'n2-icon-192.png'/" "$ROOT/sw.js" > "$NEXT/sw.js"
sed -e "s/\"name\": \"$NAME\"/\"name\": \"$NAME Next\"/" -e "s/\"short_name\": \"$NAME\"/\"short_name\": \"$NAME Next\"/" -e 's/"src": "icon-/"src": "n2-icon-/g' "$ROOT/manifest.webmanifest" > "$NEXT/manifest.webmanifest"
printf '# %s Next — staging build\n\nBuilt from [baby-dashboard-](https://github.com/miketava/baby-dashboard-) (%s %s). Do not edit here: changes are made there and copied over.\n' "$NAME" "$(git -C "$ROOT" rev-parse --abbrev-ref HEAD)" "$(git -C "$ROOT" rev-parse --short HEAD)" > "$NEXT/README.md"
echo "Copied to $NEXT"
