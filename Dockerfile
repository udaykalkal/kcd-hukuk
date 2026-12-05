# KCD Hukuk on Google Cloud Run: builds the page, then runs the relay that serves it.
# The base image is pinned by digest (audit M-02): the image is the same one tomorrow. To refresh it by hand:
#   curl -sI -H "Authorization: Bearer $(curl -s 'https://auth.docker.io/token?service=registry.docker.io&scope=repository:library/node:pull' | sed 's/.*"token":"\([^"]*\)".*/\1/')" \
#     -H "Accept: application/vnd.oci.image.index.v1+json" https://registry-1.docker.io/v2/library/node/manifests/24-slim | grep -i docker-content-digest
# then put the new sha256 on BOTH lines below and publish a test version first. Digest taken 26.11.2026 for node:24-slim.
FROM node:24-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS derleme
WORKDIR /is
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN npx vite build

FROM node:24-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530
WORKDIR /uygulama
ENV NODE_ENV=production KCD_AKTARICI_SAYFA=/uygulama/dist/index.html KCD_AKTARICI_VERI=/tmp/kcd
COPY hizmet/aktarici/package.json hizmet/aktarici/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY hizmet/aktarici/modelProfili.mjs ./modelProfili.mjs
COPY hizmet/aktarici/saglayiciBul.mjs ./saglayiciBul.mjs
COPY hizmet/aktarici/aktarici.mjs ./aktarici.mjs
COPY hizmet/aktarici/veritabani.mjs ./veritabani.mjs
COPY hizmet/aktarici/tabloDeposu.mjs ./tabloDeposu.mjs
COPY hizmet/aktarici/yedek.mjs ./yedek.mjs
COPY hizmet/aktarici/klasorBagla.mjs ./klasorBagla.mjs
COPY hizmet/aktarici/buroKur.mjs ./buroKur.mjs
COPY hizmet/aktarici/zip.mjs ./zip.mjs
COPY hizmet/aktarici/ictihatUyku.mjs ./ictihatUyku.mjs
COPY hizmet/aktarici/oranDeposu.mjs ./oranDeposu.mjs
COPY hizmet/aktarici/hesapDayanaklari.mjs ./hesapDayanaklari.mjs
COPY hizmet/aktarici/hesapGazete.mjs ./hesapGazete.mjs
COPY hizmet/aktarici/yayinIzleme.mjs ./yayinIzleme.mjs
COPY hizmet/aktarici/asgariKaynak.mjs ./asgariKaynak.mjs
COPY hizmet/aktarici/resmiOran.mjs ./resmiOran.mjs
COPY hizmet/aktarici/sayfaOnbellek.mjs ./sayfaOnbellek.mjs
COPY hizmet/aktarici/koruma.mjs ./koruma.mjs
COPY hizmet/aktarici/numaraDenetimi.mjs ./numaraDenetimi.mjs
COPY hizmet/aktarici/sure.mjs ./sure.mjs
COPY hizmet/aktarici/sabitGetir.mjs ./sabitGetir.mjs
COPY hizmet/aktarici/modelAdaptor.mjs ./modelAdaptor.mjs
COPY hizmet/aktarici/webAra.mjs ./webAra.mjs
COPY hizmet/aktarici/webAraCagri.mjs ./webAraCagri.mjs
COPY hizmet/aktarici/kasa.mjs ./kasa.mjs
COPY hizmet/aktarici/oturum.mjs ./oturum.mjs
COPY hizmet/aktarici/sayfalar.mjs ./sayfalar.mjs
COPY hizmet/aktarici/drive.mjs ./drive.mjs
COPY hizmet/aktarici/oranlar.mjs ./oranlar.mjs
COPY hizmet/aktarici/modeller.mjs ./modeller.mjs
COPY hizmet/aktarici/ictihatYolu.mjs ./ictihatYolu.mjs
COPY hizmet/aktarici/belgeYolu.mjs ./belgeYolu.mjs
COPY hizmet/aktarici/pdfYap.mjs ./pdfYap.mjs
COPY hizmet/aktarici/yazi ./yazi
COPY hizmet/aktarici/fotoYolu.mjs ./fotoYolu.mjs
COPY hizmet/aktarici/taslakYolu.mjs ./taslakYolu.mjs
COPY hizmet/aktarici/roller.mjs ./roller.mjs
COPY hizmet/aktarici/rolCalistir.mjs ./rolCalistir.mjs
COPY hizmet/aktarici/anahtarSaglik.mjs ./anahtarSaglik.mjs
COPY hizmet/aktarici/ikinciKopya.mjs ./ikinciKopya.mjs
COPY hizmet/aktarici/simge ./simge
COPY --from=derleme /is/dist/index.html ./dist/index.html
USER node
CMD ["node", "aktarici.mjs"]
