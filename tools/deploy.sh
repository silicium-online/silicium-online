#!/bin/bash
#
# Builds the page and copies it into a clone of the repository GitHub Pages publishes.
# Nothing is committed or pushed.
#
# Usage: tools/deploy.sh [folder]     (default: ../silicium-online.github.io)

set -euo pipefail
cd "$(dirname "$0")/.."

target="${1:-../silicium-online.github.io}"

# Everything else in this folder is going to be deleted
if ! git -C "$target" remote get-url origin 2>/dev/null | grep -qE '[/:]silicium-online/silicium-online\.github\.io(\.git)?$'; then
    echo "$target is not a clone of silicium-online/silicium-online.github.io." >&2
    exit 1
fi
target="$(cd "$target" && pwd)"
if [ ! -e "$target/.git" ]; then
    echo "$target is not the top folder of the repository." >&2
    exit 1
fi

cmake --build build
npm run check
npm run build

# Keep the files that only belong to the repository
rsync -a --delete --exclude /.git --exclude /README.md --exclude /CNAME dist/ "$target/"

echo
echo "The page has been copied to $target:"
git -C "$target" status --short
