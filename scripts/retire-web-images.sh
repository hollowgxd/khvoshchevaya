#!/usr/bin/env bash
# One-time migration. No volume, container, shared cache or global image prune.
set -euo pipefail
cd "$(dirname "$0")/.."
live=$(docker compose ps -q app)
[[ -n "$live" ]]
current=$(docker inspect -f '{{.Image}}' "$live")
saved=$(docker image inspect -f '{{.Id}}' "khvoshchevaya-app:before-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}")
docker exec -i "$live" node --input-type=module <scripts/check-launcher.mjs
space(){
 docker exec "$live" node -e 'const s=require("fs").statfsSync("/app");console.log("Docker free MiB:",Math.floor(s.bavail*s.bsize/1048576))'
}
space
seen=0
removed=0
while read -r id;do
 [[ "$id" == sha256:* && "$id" != "$current" && "$id" != "$saved" ]] || continue
 [[ -z "$(docker ps -aq --filter ancestor="$id")" ]] || continue
 cmd=$(docker image inspect -f '{{json .Config.Cmd}}' "$id")
 [[ "$cmd" == '["node","server.mjs"]' ]] || continue
 tags=$(docker image inspect -f '{{json .RepoTags}}' "$id")
 case "$tags" in
  '[]'|'null') target="$id";;
  '["khvoshchevaya-app:before-49313320492-1"]') target=khvoshchevaya-app:before-49313320492-1;;
  *) continue;;
 esac
 seen=$((seen+1))
 if docker image rm --no-prune "$target" >/dev/null;then removed=$((removed+1));fi
done < <(docker image ls --all --no-trunc --quiet --filter 'label=com.docker.compose.project=khvoshchevaya' --filter 'label=com.docker.compose.service=app' | sort -u)
echo "Unused web images removed: $removed of $seen eligible"
space
docker system df --format '{{.Type}} {{.Reclaimable}}' | grep -i 'build cache' || true
docker exec -i "$live" node --input-type=module <scripts/check-launcher.mjs
