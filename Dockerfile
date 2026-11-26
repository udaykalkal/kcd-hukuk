# KCD Hukuk on Google Cloud Run: builds the page, then runs the relay that serves it (docs/KURULUM-VE-BAKIM.md §4).
FROM node:24-slim AS derleme
WORKDIR /is
COPY package.json package-lock.json ./
# not `npm ci`: the lock file is written on a Mac and lacks the Linux-only optional packages
RUN npm install --ignore-scripts --no-audit --no-fund
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN npx vite build

FROM node:24-slim
WORKDIR /uygulama
ENV NODE_ENV=production KCD_AKTARICI_SAYFA=/uygulama/dist/index.html KCD_AKTARICI_VERI=/tmp/kcd
COPY hizmet/aktarici/package.json hizmet/aktarici/package-lock.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY hizmet/aktarici/aktarici.mjs ./aktarici.mjs
COPY hizmet/aktarici/veritabani.mjs ./veritabani.mjs
COPY hizmet/aktarici/tabloDeposu.mjs ./tabloDeposu.mjs
COPY hizmet/aktarici/yedek.mjs ./yedek.mjs
COPY hizmet/aktarici/ictihatUyku.mjs ./ictihatUyku.mjs
COPY hizmet/aktarici/resmiOran.mjs ./resmiOran.mjs
COPY hizmet/aktarici/sayfaOnbellek.mjs ./sayfaOnbellek.mjs
COPY hizmet/aktarici/koruma.mjs ./koruma.mjs
COPY hizmet/aktarici/simge ./simge
COPY --from=derleme /is/dist/index.html ./dist/index.html
USER node
CMD ["node", "aktarici.mjs"]
