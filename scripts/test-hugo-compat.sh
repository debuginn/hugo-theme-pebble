#!/usr/bin/env bash
# Build the example with an explicitly selected Hugo binary and validate the
# template paths affected by the old/new Site and Language APIs.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
hugo_bin=$(command -v "${1:-hugo}")
hugo_bin=$(cd "$(dirname "$hugo_bin")" && pwd)/$(basename "$hugo_bin")
work=$(mktemp -d "${TMPDIR:-/tmp}/pebble-compat.XXXXXX")
trap 'rm -rf "$work"' EXIT

theme="$work/hugo-theme-pebble"
mkdir -p "$theme"
cp -R "$root"/assets "$root"/i18n "$root"/layouts "$root"/static \
    "$root"/hugo.toml "$root"/theme.toml "$root"/exampleSite "$theme/"
# The source checkout may already contain generated output; build fresh.
rm -rf "$theme/exampleSite/public" "$theme/exampleSite/resources" "$theme/exampleSite/.hugo_build.lock"

build() {
    local destination="$work/$1" log="$work/$1.log"
    "$hugo_bin" -s "$theme/exampleSite" --themesDir "$work" -t hugo-theme-pebble \
        -d "$destination" --cacheDir "$work/cache" --noBuildLock \
        --clock 2026-12-23T00:00:00Z >"$log" 2>&1 || { cat "$log"; return 1; }
    cat "$log"
    if grep -E '^(WARN|ERROR)[[:space:]]+deprecated:' "$log"; then
        echo 'Unexpected Hugo deprecation in the example build' >&2
        return 1
    fi
}

verify() {
    python3 - "$work/$1" "${2:-base}" <<'PY'
from pathlib import Path
import json
import re
import sys

output = Path(sys.argv[1])
fixture = sys.argv[2] == "fixture"
langs = [("", "en", "English", "/"), ("zh/", "zh-Hans", "简体中文", "/zh/"),
         ("zh-hant/", "zh-Hant", "繁體中文", "/zh-hant/")]

for prefix, app_lang, label, route in langs:
    page = (output / prefix / "index.html").read_text(encoding="utf-8")
    assert f'data-current-lang="{app_lang}"' in page
    assert f'class="header-lang-current">{label}</span>' in page
    assert f'class="footer-lang-current">{label}</span>' in page
    assert '<meta name="description"' in page and '<meta name="keywords"' in page
    assert f'rel="canonical" href="https://pebble.debuginn.com{route}"' in page
    for _, target_lang, target_label, target_route in langs:
        for attr in ("data-lang-option", "data-footer-lang-option", "data-lang-modal-option"):
            assert f'<a href="{target_route}" {attr}="{target_lang}">{target_label}</a>' in page
    for href in ("en", "zh-CN", "zh-Hant"):
        assert f'hreflang="{href}"' in page
    if fixture:
        match = re.search(r'<script id="pricing-schedule" type="application/json">(.*?)</script>', page)
        if app_lang == "zh-Hant":
            assert match is None, "Schedule must remain language specific"
        else:
            assert match, f"Missing pricing schedule: {app_lang}"
            price = json.loads(match.group(1))["lifetime"][0]["price"]
            assert price == ("8.99" if app_lang == "en" else "19.99")

# A missing page translation should point to that language's home; available
# translations should point to their actual page URL.
page = (output / "blog/post-one/index.html").read_text(encoding="utf-8")
assert 'href="/zh/blog/post-one/" data-lang-option="zh-Hans"' in page
assert 'href="/zh-hant/" data-lang-option="zh-Hant"' in page
assert list(output.rglob("llms.txt")) == [output / "llms.txt"]
llms = (output / "llms.txt").read_text(encoding="utf-8")
activity = (output / "activities/markdown-example/index.html").read_text(encoding="utf-8")
if fixture:
    assert llms.startswith("# Compatibility fixture\n"), llms[:100]
    assert "Fixture summary" in llms
    assert 'class="activity-channel-link" href="https://example.com/"' in activity
    assert "Fixture channel" in activity
else:
    assert '## Languages' in llms
    for _, _, label, route in langs:
        assert f'[{label}](https://pebble.debuginn.com{route})' in llms
    assert 'class="activity-channel-link" href="https://example.com/"' not in activity
print(f"Validated multilingual, metadata, routing, llms and activity output ({sys.argv[2]})")
PY
}

build base
verify base
# Existing consumers can override lang-meta without the newer label field.
mkdir -p "$theme/exampleSite/layouts/partials"
sed '/"label" (partial "compat\/language-label.html" \$lang)/d' "$theme/layouts/partials/lang-meta.html" > "$theme/exampleSite/layouts/partials/lang-meta.html"
build legacy-meta-override
verify legacy-meta-override
rm "$theme/exampleSite/layouts/partials/lang-meta.html"



# Exercise each data API with a nonempty project-owned fixture. Do not modify
# real site data or example content in the source checkout.
mkdir -p "$theme/exampleSite/data"
cat > "$theme/exampleSite/data/pricing_schedule.toml" <<'TOML'
[[en.lifetime]]
starts_at = "2027-01-01T00:00:00Z"
ends_at = "2027-01-08T00:00:00Z"
price = "8.99"
original_price = "9.99"

[[zh.lifetime]]
starts_at = "2027-01-01T00:00:00Z"
price = "19.99"
TOML
cat > "$theme/exampleSite/data/channel_links.json" <<'JSON'
{"platforms":{"fixture":{"name":"Fixture channel","icon":"/assets/pebble-light.svg"}},"hosts":{"example.com":"fixture"}}
JSON
cat > "$theme/exampleSite/data/llms.toml" <<'TOML'
title = "Compatibility fixture"
summary = "Fixture summary"
TOML
build fixture
verify fixture fixture

# A project remaining on an old binary must also retain its existing config;
# v0.173 removes these keys at parse time, before the theme runs.
version=$("$hugo_bin" version)
if python3 - "$version" <<'PY'
import re, sys
version = re.search(r"\bv(\d+)\.(\d+)\.(\d+)", sys.argv[1])
assert version, sys.argv[1]
raise SystemExit(0 if tuple(map(int, version.groups())) < (0, 158, 0) else 1)
PY
then
    python3 - "$theme/exampleSite/hugo.toml" <<'PY'
from pathlib import Path
import re, sys
p = Path(sys.argv[1]); text = p.read_text(encoding="utf-8")
text = text.replace('locale = "en-US"', 'languageCode = "en-us"', 1)
text = re.sub(r'(?m)^label = ("[^"]+")$', r'languageName = \1', text)
text = re.sub(r'(?m)^\[languages\.[^\]]+\.params\]\npebbleLanguageLabel = "[^"\n]+"\n\n', '', text)
p.write_text(text, encoding="utf-8")
PY
    build legacy-config
    verify legacy-config fixture
fi
printf 'Pebble compatibility checks passed with %s\n' "$version"
