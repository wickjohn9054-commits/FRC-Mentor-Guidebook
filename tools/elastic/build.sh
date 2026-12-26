#!/usr/bin/env bash
# Builds the practice copy of Elastic that runs inside the walkthrough page.
# Needs git, python3 with Pillow, and Flutter 3.50.1 on the PATH. Takes a few minutes.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
site="$(cd "$here/../.." && pwd)"
work="${1:-$(mktemp -d)}"
# Elastic 2027.0.0-beta1, plus the commits up to 18 December 2026
commit=6b9aa065538f3e3cd0d1000780ebe9c9c3ecb520
if [ ! -d "$work/elastic" ]; then
  git init -q "$work/elastic"
  git -C "$work/elastic" fetch -q --depth 1 https://github.com/Gold872/elastic_dashboard "$commit"
  git -C "$work/elastic" checkout -q FETCH_HEAD
fi
cd "$work/elastic"
git checkout -q . && git clean -fdq lib web
git apply "$here/practice-copy.patch"
flutter build web --release --no-web-resources-cdn
python3 "$here/shrink.py" build/web "$site/static/elastic"
cp LICENSE "$site/static/elastic/LICENSE.txt"
