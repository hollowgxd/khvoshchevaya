FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5832
COPY package.json launcher-server.mjs launcher-update.json macos-release.json ./
COPY shared/native-feed.js shared/native-lobby.js shared/native-match.js shared/native-probe.js ./shared/
COPY public/launcher.html ./public/
COPY public/images/don-face-v2.png ./public/images/
COPY public/night/ ./public/night/
USER node
EXPOSE 5832
# Use a loopback HTTP request without spawning another JS runtime during a match.
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 CMD ["/bin/bash","-ec","exec 3<>/dev/tcp/127.0.0.1/$PORT; printf 'GET /health HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3; read -r proto status rest <&3; [[ $proto == HTTP/* && $status == 200 ]]"]
CMD ["node","launcher-server.mjs"]
