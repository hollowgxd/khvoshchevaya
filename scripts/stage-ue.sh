#!/bin/bash
set -euo pipefail
source scripts/ue-release.env
base="$HOME/.local/share/khvosh-prod/slots"
mkdir -p "$base"
dest="$base/$VERSION"
# 0.3.2 shipped debug symbols. The private server-0.3.2-compact draft
# contains the same loadable sections and client manifests without symbols.
# Keep the original descriptor and full server backup available for rollback.
full032=cd91d485b13dd6a658143379213605bcb9107b0f3c8b0c24aacb5474f570b12d
small032=b3bc7064887c70523085cd6ca096e0b440fab573e1d139ceefe1679a5b7d1031
compact032(){
  [[ "$1" == 0.3.2 && "$2" == "$full032" ]]
}
if compact032 "$VERSION" "$SHA"; then
 if [[ -f "$dest/.digest" && $(cat "$dest/.digest") == "$small032" ]] ||
    [[ ! -e "$dest" && ${KHVOSH_COMPACT:-false} == true ]]; then
  SHA=$small032
  PACK_MIB=206
  SERVER_MIB=352
 fi
fi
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
  if compact032 "$old" "$digest" && [[ -f "$base/$old/.digest" && $(cat "$base/$old/.digest") == "$small032" ]]; then
   digest=$small032
  fi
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
pack=${PACK_MIB:-564}
server=${SERVER_MIB:-440}
need=$(( pack + server + 640 ))
d=$(mktemp -d "$base/.download-XXXXXX")
ram=
cleanup_stage(){
 rm -rf -- "$d"
 if [[ -n "$ram" ]]; then rm -rf -- "$ram"; fi
}
trap cleanup_stage EXIT
archive="$d/ue.tgz"
if ((free < need)); then
 # Keep the unpacked slot on disk for an atomic move. Only the temporary
 # compressed file may use tmpfs. Leave room for Docker and the live game.
 available=$(awk '/^MemAvailable:/{print int($2/1024)}' /proc/meminfo)
 shm=$(df -Pm /dev/shm | awk 'END{print $4}')
 if [[ $(stat -f -c %T /dev/shm) != tmpfs || ! -w /dev/shm ]] ||
    (( free < server + 880 || shm < pack + 128 || available < pack + 768 )); then
  echo "Insufficient staging space (MiB): disk=$free tmpfs=$shm memory=$available"
  exit 1
 fi
 ram=$(mktemp -d /dev/shm/khvosh-stage-XXXXXXXX)
 archive="$ram/ue.tgz"
 echo "Temporary archive on tmpfs; disk=$free MiB memory=$available MiB"
fi
[[ "$STAGE_URL" == https://release-assets.githubusercontent.com/* ]] || { echo "Stage a signed asset URL first";exit 1; }
curl -fsS --retry 2 --max-filesize "$((pack * 1048576))" "$STAGE_URL" -o "$archive"
echo "$SHA  $archive" | sha256sum -c -
mkdir "$d/bundle"
paths=(LinuxServer linux/current.json)
if [[ "$PUBLIC_PLATFORMS" == linux,win64 ]];then paths+=(win64/current.json);fi
tar --no-same-owner -xzf "$archive" -C "$d/bundle" "${paths[@]}"
test -x "$d/bundle/LinuxServer/Khvosh/Binaries/Linux/KhvoshServer-Linux-Shipping"
echo "$SHA" > "$d/bundle/.digest"
mv -T "$d/bundle" "$dest"
du -sh "$dest"
