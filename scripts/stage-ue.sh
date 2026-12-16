#!/bin/bash
set -euo pipefail
source scripts/ue-release.env
base="$HOME/.local/share/khvosh-prod/slots"
mkdir -p "$base"
dest="$base/$VERSION"
reuse=no
if [[ -f "$dest/.digest" ]] && [[ $(cat "$dest/.digest") == "$SHA" ]]; then
 reuse=yes
 [[ ! -L "$dest" && -x "$dest/LinuxServer/Khvosh/Binaries/Linux/KhvoshServer-Linux-Shipping" && -s "$dest/linux/current.json" ]]
else
 [[ ! -e "$dest" && ! -L "$dest" ]]
 [[ "${STAGE_URL:-}" == https://release-assets.githubusercontent.com/* ]] || { echo "Stage a signed asset URL first";exit 1; }
fi
if [[ -n ${RETIRE:-} ]]; then
 [[ "$RETIRE" =~ ^([0-9]+[.][0-9]+[.][0-9]+):([a-f0-9]{64})$ ]] || exit 1
 old="${BASH_REMATCH[1]}"; digest="${BASH_REMATCH[2]}"
 if [[ -d "$base/$old" ]]; then
  [[ "$old" != "$VERSION" && ! -L "$base/$old" && $(cat "$base/$old/.digest") == "$digest" ]]
  prior=$(docker ps -q --filter label=com.docker.compose.project=khvoshchevaya --filter label=com.docker.compose.service=app)
  [[ -n "$prior" ]]
  live=$(docker exec "$prior" node -p 'process.env.KHVOSH_VERSION')
  [[ "$live" =~ ^[0-9]+[.][0-9]+[.][0-9]+$ && "$old" != "$live" && -d "$base/$live" ]]
  [[ "$(printf '%s\n' "$old" "$live"|sort -V|head -1)" == "$old" ]]
  if [[ "$reuse" == yes ]]; then [[ "$live" == "$VERSION" ]]; fi
  containers=$(docker ps -aq)
  [[ -n "$containers" ]]
  mounts=$(docker inspect $containers --format '{{range .Mounts}}{{println .Source}}{{end}}')
  if grep -Fq "$base/$old" <<< "$mounts";then exit 1;fi
  echo "Retiring inactive verified slot $old, preserving $live"
  rm -rf --one-file-system -- "$base/$old"
 fi
fi
if [[ "$reuse" == yes ]]; then exit 0; fi
free=$(df -Pm "$base"|awk 'END{print $4}')
need=$(( ${PACK_MIB:-564} + ${SERVER_MIB:-440} + 640 ))
if ((free < need));then echo "Need $need MiB to stage alongside live server, have $free MiB";exit 1;fi
d=$(mktemp -d "$base/.download-XXXXXX")
trap 'rm -rf -- "$d"' EXIT
[[ "$STAGE_URL" == https://release-assets.githubusercontent.com/* ]] || { echo "Stage a signed asset URL first";exit 1; }
curl -fsS --retry 2 "$STAGE_URL" -o "$d/ue.tgz"
echo "$SHA  $d/ue.tgz" | sha256sum -c -
mkdir "$d/bundle"
paths=(LinuxServer linux/current.json)
if [[ "$PUBLIC_PLATFORMS" == linux,win64 ]];then paths+=(win64/current.json);fi
tar --no-same-owner -xzf "$d/ue.tgz" -C "$d/bundle" "${paths[@]}"
test -x "$d/bundle/LinuxServer/Khvosh/Binaries/Linux/KhvoshServer-Linux-Shipping"
echo "$SHA" > "$d/bundle/.digest"
mv -T "$d/bundle" "$dest"
du -sh "$dest"
