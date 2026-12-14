FROM node:24-bookworm-slim AS desktop
RUN apt-get update && apt-get install -y --no-install-recommends \
    xvfb xauth libgtk-3-0 libnss3 libasound2 libgbm1 libxss1 fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

FROM desktop
ARG TARGETARCH
COPY .npm-cache/ui/obsidian-${TARGETARCH}.tar.gz /tmp/obsidian.tar.gz
RUN mkdir /opt/obsidian && tar xzf /tmp/obsidian.tar.gz --strip-components=1 -C /opt/obsidian && rm /tmp/obsidian.tar.gz
WORKDIR /home/node/project
COPY --chown=node ["example-vault/Welcome.md", "example-vault/Make it yours.md", "example-vault/Grow the Deck.md", "example-vault/demo-image.png", "example-vault/"]
COPY --chown=node example-vault/.obsidian/plugins/native-slides/data.json main.js manifest.json styles.css example-vault/.obsidian/plugins/native-slides/
COPY scripts/vault-cdp.mjs scripts/check-slides-chrome.mjs scripts/test-ui.mjs scripts/
COPY .npm-cache/ui/*-theme.css /tmp/
COPY .npm-cache/ui/noto.ttf /usr/local/share/fonts/
USER node
RUN mkdir /tmp/shots
ENV NS_ALLOW_FOCUSED_WINDOW=1 NS_XVFB=1
CMD ["timeout", "180", "xvfb-run", "-a", "-s", "-screen 0 1440x1000x24", "node", "scripts/test-ui.mjs"]
