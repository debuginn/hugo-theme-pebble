#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
mkdir -p exampleSite/themes
if [ ! -e exampleSite/themes/hugo-theme-pebble ]; then
  ln -s "$root" exampleSite/themes/hugo-theme-pebble
fi
export BUILD_VERSION_DATE=$(date +%Y%m%d)
export HUGO_PARAMS_THEME_VERSION="$BUILD_VERSION_DATE$(git rev-parse --short=7 HEAD)"
export HUGO_PARAMS_ASSETS_VERSION="$HUGO_PARAMS_THEME_VERSION"
hugo --source exampleSite --minify "$@"
scripts/write-build-version.sh exampleSite/public
