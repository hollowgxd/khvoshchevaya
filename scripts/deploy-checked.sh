#!/usr/bin/env bash
set -euo pipefail
# Replace only this project's web service. Keep the last running image for rollback.
cd "$(dirname "$0")/.."
docker compose config -q
previous=$(docker compose ps -q app)
if [[ -z "$previous" ]]; then echo "No running app in this project; verify deployment target"; exit 1; fi
printf "Workspace free MiB: ";df -Pm .|awk 'END{print $4}'
docker exec "$previous" node -e 'const fs=require("fs"),s=fs.statfsSync("/app");console.log("Docker free MiB:",Math.floor(s.bavail*s.bsize/1048576));fetch("http://127.0.0.1:"+process.env.PORT+"/health").then(r=>r.json()).then(s=>console.log("App healthy:",s.ok===true,"idle:",s.rooms===0))'
if (( $(df -Pk . | awk 'END{print $4}') < 2097152 )); then echo 'Insufficient build space';exit 1;fi
echo 'Build space check passed'
backup="khvoshchevaya-app:before-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
docker image tag "$(docker inspect -f '{{.Image}}' "$previous")" "$backup"
echo "Previous image preserved as $backup"
docker compose build app
# Check the candidate off the public port before switching.
probe='const get=async path=>{const r=await fetch("http://127.0.0.1:"+process.env.PORT+path);if(!r.ok)throw Error(path);return r};
if(!(await (await get("/health")).json()).ok)throw Error("health");
if(!(await (await get("/")).text()).includes("id=\"app\""))throw Error("web");
if(!(await (await get("/launcher.html")).text()).includes("Скачать лаунчер"))throw Error("landing");
if(typeof (await (await get("/native/win64/status.json")).json()).available!=="boolean")throw Error("feed");'
candidate=$(docker compose run -d --no-deps app)
cleanup(){ docker rm -f "$candidate" >/dev/null 2>&1 || true; }
trap cleanup EXIT
check(){
 for i in {1..20}; do
  if docker exec "$1" node --input-type=module -e "$probe" >/dev/null 2>&1;then return 0;fi
  sleep 2
 done
 return 1
}
check "$candidate"
echo 'Candidate: web, launcher, health and release status OK'
cleanup;trap - EXIT
[[ "$(docker compose ps -q app)" == "$previous" ]]
docker exec "$previous" node -e 'fetch("http://127.0.0.1:"+process.env.PORT+"/health").then(r=>r.json()).then(s=>{if(!s.ok||s.rooms!==0){console.error("Not idle; keeping existing app");process.exit(1)}})'
echo 'Current app idle'
rollback(){
 echo "Restoring prior image"
 printf 'services:\n  app:\n    image: %s\n' "$backup" | docker compose -f compose.yaml -f - up --no-build -d --no-deps app
 exit 1
}
docker compose up -d --no-deps --no-build app || rollback
check "$(docker compose ps -q app)" || rollback
echo 'Live container: web, launcher, health and release status OK'
docker compose ps app
