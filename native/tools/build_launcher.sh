#!/usr/bin/env bash
# Build the Windows bootstrapper, bound to the operator's production HTTPS feed.
set -euo pipefail
cd "$(dirname "$0")/.."
origin=${1:?usage: build_launcher.sh https://host/native/win64}
[[ $origin =~ ^https://[a-zA-Z0-9.:-]+(/[a-zA-Z0-9._-]+)*$ ]] || exit 2
mkdir -p Staged
(cd launcher && go test ./... && CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -X main.Origin=$origin" -o ../Staged/KhvoshLauncher.exe .)
(cd Staged && zip -q -j KhvoshLauncher-win64.zip KhvoshLauncher.exe)
