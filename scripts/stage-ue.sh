#!/bin/bash
set -euo pipefail
source scripts/ue-release.env
base="$HOME/.local/share/khvosh-prod/slots"
mkdir -p "$base"
dest="$base/$VERSION"
if [[ -f "$dest/.digest" ]] && [[ $(cat "$dest/.digest") == "$SHA" ]]; then exit 0; fi
[[ ! -e "$dest" ]]
(( $(df -Pm "$base" | awk 'END{print $4}') > 1580 ))
d=$(mktemp -d "$base/.download-XXXXXX")
trap 'rm -rf -- "$d"' EXIT
[[ "$STAGE_URL" == https://release-assets.githubusercontent.com/* ]] || { echo "Stage a signed asset URL first";exit 1; }
curl -fsS --retry 2 "$STAGE_URL" -o "$d/ue.tgz"
echo "$SHA  $d/ue.tgz" | sha256sum -c -
mkdir "$d/bundle"
tar --no-same-owner -xzf "$d/ue.tgz" -C "$d/bundle" LinuxServer linux/current.json
test -x "$d/bundle/LinuxServer/Khvosh/Binaries/Linux/KhvoshServer-Linux-Shipping"
echo "$SHA" > "$d/bundle/.digest"
mv -T "$d/bundle" "$dest"
du -sh "$dest"
