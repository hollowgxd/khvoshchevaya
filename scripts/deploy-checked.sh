#!/usr/bin/env bash
set -euo pipefail
# Replace only this project's web service. Keep the last running image for rollback.
cd "$(dirname "$0")/.."
base="$HOME/.local/share/khvosh-prod"
mkdir -p "$base"/{tls,slots}
if [[ ! -s "$base/tls/cert.pem" ]];then
 test ! -f "$base/tls/key.pem"
 (umask 077; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -sha256 -nodes -days 1095 -subj '/CN=Khvosh Updates' -addext 'subjectAltName=IP:104.252.175.132' -addext 'extendedKeyUsage=serverAuth' -keyout "$base/tls/key.pem" -out "$base/tls/cert.pem")
fi
openssl x509 -in "$base/tls/cert.pem" -noout -fingerprint -sha256
export KHVOSH_UID="$(id -u):$(id -g)"
source scripts/ue-release.env; export VERSION PUBLIC_PLATFORMS
for platform in ${PUBLIC_PLATFORMS//,/ }; do
 url="https://github.com/$GITHUB_REPOSITORY/releases/download/v$VERSION"
 key="${platform^^}_LAUNCHER"
 curl --retry 2 -fsSL "$url/$platform.json" | cmp - "$base/slots/$VERSION/$platform/current.json"
 actual=$(curl --retry 2 -fsSL "$url/KhvoshLauncher-$platform.zip"|sha256sum|cut -d' ' -f1)
 [[ "$actual" == "${!key}" ]] || exit 1
 echo "PASS: $platform public launcher and manifest"
done
docker compose config -q
previous=$(docker compose ps -q app)
if [[ -z "$previous" ]]; then echo "No running app in this project; verify deployment target"; exit 1; fi
# Do not replace the live service if another listener owns TCP 443.
if ! docker port "$previous" 18443/tcp 2>/dev/null | grep -qE ':443$'; then
 if awk '$2 ~ /:01BB$/ && $4=="0A" {used=1} END{exit !used}' /proc/net/tcp /proc/net/tcp6; then
  echo 'HTTPS port 443 already in use; keeping existing app'; exit 1
 fi
fi
prior_public=$(docker exec "$previous" node -p 'process.env.KHVOSH_PUBLIC')
prior_version=$(docker exec "$previous" node -p 'process.env.KHVOSH_VERSION')
[[ "$prior_version" =~ ^[0-9]+[.][0-9]+[.][0-9]+$ && -d "$base/slots/$prior_version" ]]
# Reuse cached runtime layers only when space is tight.
space(){
 local workspace storage
 workspace=$(df -Pm .|awk 'END{print $4}')
 storage=$(docker exec "$previous" node -e 'const s=require("fs").statfsSync("/app");console.log(Math.floor(s.bavail*s.bsize/1048576))')
 echo "Free MiB: workspace=$workspace Docker=$storage"
 if (( workspace < $1 || storage < $1 ));then echo 'Insufficient build space';exit 1;fi
}
if docker image inspect node:24-bookworm-slim >/dev/null 2>&1 || [[ "$(docker exec "$previous" node -p "process.report.getReport().header.glibcVersionRuntime")" == 2.* ]];then space 880;else space 1152;fi
echo "Host resources: $(nproc) logical CPUs"; free -m | head -2; df -Pm . | tail -1 | awk '{print "Workspace free MiB:",$4}'
backup="khvoshchevaya-app:before-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
docker image tag "$(docker inspect -f '{{.Image}}' "$previous")" "$backup"
echo "Previous image preserved as $backup"
DOCKER_BUILDKIT=1 docker compose build app
space 800
# Check the candidate off the public port before switching.
require_idle(){
 docker exec "$previous" node -e 'fetch("http://127.0.0.1:"+process.env.PORT+"/health").then(r=>r.json()).then(s=>{if(!s.ok||s.rooms!==0){console.error("Not idle; keeping existing app");process.exit(1)}})'
}
memory_events(){
 docker exec "$1" node -e '
  const fs=require("node:fs");
  for(const key of ["memory.max","memory.peak","memory.events"]){
   try{console.log(key,fs.readFileSync("/sys/fs/cgroup/"+key,"utf8").trim())}
   catch{console.log(key,"unavailable")}
  }'
}
require_idle
echo 'Current app memory counters'
memory_events "$previous"
limit=$(awk '/^    mem_limit: [0-9]+m[[:space:]]*$/ {sub(/m.*/, "", $2); print $2}' compose.yaml)
[[ "$limit" =~ ^[0-9]+$ ]]
# Give the image builder time to exit. Never spend the 64 MiB host reserve.
for attempt in {1..13}; do
 available=$(awk '/^MemAvailable:/{print int($2/1024)}' /proc/meminfo)
 [[ "$available" =~ ^[0-9]+$ ]]
 echo "Candidate budget $limit MiB, available $available MiB"
 if (( available >= limit + 64 || attempt == 13 ));then break;fi
 sleep 5
done
if (( available < limit + 64 ));then
 echo "Insufficient headroom to test UE ($available MiB available), keeping existing app"
 exit 1
fi
candidate=$(docker compose run -d --no-deps app node --import ./launcher-server.mjs --input-type=module -e \
 "import {probeCandidate} from './shared/native-probe.js'; await probeCandidate()")
cleanup(){ docker rm -f "$candidate" >/dev/null 2>&1 || true; }
trap cleanup EXIT
check(){
 for i in {1..20}; do
  if docker exec -i "$1" node --input-type=module <scripts/check-launcher.mjs;then return 0;fi
  sleep 2
 done
 return 1
}
check "$candidate"
require_idle
echo 'Checking Office startup and the first 25 seconds of simulation'
probe=0
docker exec "$candidate" sh -ec '
 touch /tmp/probe-start
 for i in $(seq 1 130); do
  if [ -s /tmp/probe-result ]; then
   cat /tmp/probe-memory
   read -r result </tmp/probe-result
   echo "$result"
   test "$result" = PASS
   exit 0
  fi
  sleep 1
 done
 echo "Timed out waiting for Office"
 exit 1' || probe=$?
echo 'Candidate memory counters'
memory_events "$candidate"
if (( probe != 0 ));then echo 'UE candidate failed, keeping existing app'; exit 1;fi
echo 'PASS UE dedicated server: Office ready and stable for 25s'
echo 'Candidate: launcher only, health and release status OK'
cleanup;trap - EXIT
[[ "$(docker compose ps -q app)" == "$previous" ]]
require_idle
echo 'Current app idle'
rollback(){
 echo "Restoring prior image"
 printf 'services:\n  app:\n    image: %s\n' "$backup" | PUBLIC_PLATFORMS="$prior_public" VERSION="$prior_version" docker compose -f compose.yaml -f - up --no-build -d --no-deps app
 exit 1
}
docker compose up -d --no-deps --no-build app || rollback
check "$(docker compose ps -q app)" || rollback
docker exec "$(docker compose ps -q app)" node -e 'if(require("fs").existsSync("/app/dist"))process.exit(1)' || rollback
echo 'Live container: health and release status OK'
docker compose ps app
