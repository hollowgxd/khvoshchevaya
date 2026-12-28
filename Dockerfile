FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5832
COPY package.json launcher-server.mjs launcher-update.json macos-release.json ./
COPY shared/native-feed.js shared/native-lobby.js shared/native-match.js ./shared/
COPY public/launcher.html ./public/
COPY public/images/don-face-v2.png ./public/images/
COPY public/night/ ./public/night/
USER node
EXPOSE 5832
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","launcher-server.mjs"]
