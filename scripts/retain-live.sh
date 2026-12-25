#!/usr/bin/env bash
# Called under the deployment workflow's concurrency lock. Never switch containers.
set -euo pipefail
source scripts/ue-release.env
export VERSION PUBLIC_PLATFORMS
[[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
base="$HOME/.local/share/khvosh-prod/slots"
[[ "$(realpath -e "$base")" == "$base" && ! -L "$base/$VERSION" ]]
[[ -x "$base/$VERSION/LinuxServer/Khvosh/Binaries/Linux/KhvoshServer-Linux-Shipping" ]]
[[ $(cat "$base/$VERSION/.digest") == "$SHA" ]]
live=$(docker compose ps -q app)
[[ "$live" =~ ^[a-f0-9]+$ ]]
check(){
 [[ $(docker compose ps -q app) == "$live" ]]
 [[ $(docker exec "$live" node -p 'process.env.KHVOSH_VERSION') == "$VERSION" ]]
 [[ $(docker inspect "$live" --format '{{range .Mounts}}{{if eq .Destination "/game"}}{{.Source}}{{end}}{{end}}') == "$base/$VERSION" ]]
 docker exec "$live" node -e 'fetch("http://127.0.0.1:"+process.env.PORT+"/health").then(r=>r.json()).then(s=>{if(!s.ok||s.mode!=="launcher")process.exit(1)})'
}
check
docker exec -i "$live" node --input-type=module <scripts/check-launcher.mjs
df -Pm "$base"
for dir in "$base"/*; do
 old=${dir##*/}
 [[ "$old" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && -d "$dir" && ! -L "$dir" && "$old" != "$VERSION" ]] || continue
 [[ $(printf '%s\n' "$old" "$VERSION"|sort -V|head -1) == "$old" ]] || continue
 [[ -f "$dir/.digest" && ! -L "$dir/.digest" && -x "$dir/LinuxServer/Khvosh/Binaries/Linux/KhvoshServer-Linux-Shipping" ]] || continue
 # Require an independently published rollback descriptor. Never execute it.
 if ! descriptor=$(curl -fsSL --max-time 25 --retry 1 "https://github.com/hollowgxd/khvoshchevaya/releases/download/v$old/deploy.json" | python3 scripts/select-release.py "$old" 2>/dev/null); then echo "Keep unverified $old"; continue; fi
 digest=$(sed -n 's/^SHA=//p' <<<"$descriptor")
 [[ "$digest" =~ ^[a-f0-9]{64}$ && "$(cat "$dir/.digest")" == "$digest" ]] || { echo "Keep unmatched $old"; continue; }
 check
 containers=$(docker ps -aq)
 [[ -n "$containers" ]]
 mounts=$(docker inspect $containers --format '{{range .Mounts}}{{println .Source}}{{end}}')
 [[ -n "$mounts" ]]
 if grep -Fq "$dir" <<<"$mounts"; then echo "Keep mounted $old"; continue; fi
 targets=$(findmnt -rn -o TARGET)
 [[ -n "$targets" ]]
 if awk -v p="$dir/" '$0==substr(p,1,length(p)-1)||index($0,p)==1{f=1} END{exit !f}' <<<"$targets"; then echo "Keep mount $old"; continue; fi
 du -sh "$dir"
 rm -rf --one-file-system -- "$dir"
 echo "Removed inactive verified server $old, live $VERSION"
done
check
df -Pm "$base"
current=$(docker inspect -f '{{.Image}}' "$live")
[[ "$current" =~ ^sha256:[a-f0-9]{64}$ ]]
images=$(docker image ls --no-trunc --filter label=com.docker.compose.project=khvoshchevaya --filter label=com.docker.compose.service=app --format '{{.Repository}}:{{.Tag}} {{.ID}}')
while read -r tag id; do
 [[ "$tag" =~ ^khvoshchevaya-app:before-[0-9]+-[0-9]+$ && "$id" =~ ^sha256:[a-f0-9]{64}$ && "$id" != "$current" ]] || continue
 check
 refs=$(docker ps -aq --filter ancestor="$id")
 [[ -z "$refs" && $(docker image inspect -f '{{.Id}}' "$tag") == "$id" ]] || continue
 docker image rm --no-prune "$tag"
done <<< "$images"
check
df -Pm "$base"
