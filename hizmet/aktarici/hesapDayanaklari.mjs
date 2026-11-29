// Consolidated primary texts supplement the Gazette index when an amendment has an uninformative title.
import { createHash } from "node:crypto";
const usul = "Usul ve genel", icra = "İcra ve iflas", is = "İş hukuku", ceza = "Ceza";
const aile = "Aile ve miras", kira = "Kira ve taşınmaz", zarar = "Tazminat", ticaret = "Ticaret", vergi = "Vergi ve idare";
const laws = [
  ["1.5.3095","Kanuni Faiz ve Temerrüt Faizi",[usul,icra,kira,ticaret,zarar]],
  ["1.5.6100","Hukuk Muhakemeleri Kanunu",[usul,icra]],
  ["1.3.2004","İcra ve İflas Kanunu",[icra,ticaret]],
  ["1.3.7201","Tebligat Kanunu",[usul,icra,vergi]],
  ["1.5.4857","İş Kanunu",[is]], ["1.5.1475","1475 sayılı İş Kanunu",[is]],
  ["1.5.5510","Sosyal Sigortalar ve Genel Sağlık Sigortası Kanunu",[is,zarar]],
  ["1.5.6356","Sendikalar ve Toplu İş Sözleşmesi Kanunu",[is]], ["1.5.4447","İşsizlik Sigortası Kanunu",[is]],
  ["1.5.4054","Rekabetin Korunması Hakkında Kanun",[ticaret]],
  ["1.5.5237","Türk Ceza Kanunu",[ceza]], ["1.5.5271","Ceza Muhakemesi Kanunu",[ceza]],
  ["1.5.5275","Ceza ve Güvenlik Tedbirlerinin İnfazı Hakkında Kanun",[ceza]],
  ["1.5.5395","Çocuk Koruma Kanunu",[ceza]],
  ["1.5.4721","Türk Medenî Kanunu",[aile,kira]], ["1.5.6098","Türk Borçlar Kanunu",[kira,zarar,is,icra,ticaret]],
  ["1.5.2918","Karayolları Trafik Kanunu",[zarar]], ["1.5.2942","Kamulaştırma Kanunu",[kira]],
  ["1.5.6102","Türk Ticaret Kanunu",[ticaret,icra]], ["1.5.6769","Sınai Mülkiyet Kanunu",[ticaret]],
  ["1.4.193","Gelir Vergisi Kanunu",[vergi,is,kira,ticaret]], ["1.4.213","Vergi Usul Kanunu",[vergi]],
  ["1.5.3065","Katma Değer Vergisi Kanunu",[vergi]], ["1.3.6183","Amme Alacaklarının Tahsil Usulü",[usul,vergi]],
  ["1.5.2577","İdari Yargılama Usulü Kanunu",[usul,vergi]], ["1.5.492","Harçlar Kanunu",[usul,icra,kira,ticaret]],
  ["1.5.488","Damga Vergisi Kanunu",[usul,is,vergi,ticaret]], ["1.3.7338","Veraset ve İntikal Vergisi Kanunu",[aile]],
];
const lawDocuments = laws.map(([file,name,gruplar]) => ({
  tablo: "kanun-" + file.split(".").at(-1), ad: name, gruplar,
  adres: "https://www.mevzuat.gov.tr/MevzuatMetin/" + file + ".pdf",
}));

const tariffDocuments = [
  ["veraset-2026", "GİB · 2026 veraset ve intikal vergisi tarifesi", [aile], "https://cdn.gib.gov.tr/api/gibportal-file/file/getFile?objectKey=MEVZUAT_TEBLIGLER%2FUNIVERSAL%2F2025%2F7338_Teblig57.pdf"],
  ["damga-2026", "GİB · 2026 damga vergisi tebliği", [usul,is,ticaret], "https://cdn.gib.gov.tr/api/gibportal-file/file/getFile?objectKey=MEVZUAT_TEBLIGLER%2FUNIVERSAL%2F2025%2F488_Teblig71.pdf"],
  ["kidem-2026", "ÇSGB · kıdem tazminatı tavanları", [is], "https://csgb.gov.tr/Media/ydelgoxf/kidem-tazminati-yillar-1980-2026.pdf"],
  ["bilirkisi-2026", "Adalet Bakanlığı · 2026 bilirkişilik tarifesi", [usul], "https://rayp.adalet.gov.tr/resimler/109/dosya/2026-yili-bilirkisilik-asgari-ucret-tarifesi06-01-20268-15-am.pdf"],
  ["arabuluculuk-2026", "Adalet Bakanlığı · 2026 arabuluculuk tarifesi", [usul], "https://adb.adalet.gov.tr/Resimler/SayfaDokuman/202512261346231902026%20Y%C4%B1l%C4%B1%20Arabuluculuk%20Asgari%20%C3%9Ccret%20Tarifesi.pdf"],
  ["spk-kar-payi", "SPK · Kâr Payı Rehberi", [ticaret], "https://spk.gov.tr/data/61e36c231b41c61270320816/859e4db6594df9526ad7142bdd5d9c02.pdf"],
].map(([id, ad, gruplar, adres]) => ({tablo: "belge-" + id, ad, gruplar, adres}));
export const DAYANAKLAR = [...lawDocuments, ...tariffDocuments];

async function pdfOzeti(response) {
  if (response.status !== 200 || !response.body || !/pdf|octet-stream/i.test(response.headers.get("content-type") ?? "")) throw Error();
  const reader = response.body.getReader(), hash = createHash("sha256");
  let length = 0, prefix = Buffer.alloc(0), tail = Buffer.alloc(0);
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 12000000) { await reader.cancel(); throw Error(); }
      const chunk = Buffer.from(value);
      if (prefix.length < 5) prefix = Buffer.concat([prefix,chunk.subarray(0,5)]).subarray(0,5);
      tail = Buffer.concat([tail,chunk.subarray(-1024)]).subarray(-1024);
      hash.update(chunk);
    }
  } finally { reader.releaseLock(); }
  if (prefix.toString() !== "%PDF-" || !tail.includes("%%EOF")) throw Error();
  return hash.digest("hex");
}

/** Read on manual POST only. First sight establishes a reviewable baseline. PDF differences require legal review. */
export async function hesapDayanaklariniKontrol(once, getir, year, sources = DAYANAKLAR) {
  const result = {};
  const gib = "https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=";
  const years = new Set([year, ...Object.keys(once).filter(k => /^gib-tarife-\d{4}$/.test(k)).map(k => Number(k.slice(-4)))]);
  const documents = [...sources, ...[...years].map(y => ({
    tablo: "gib-tarife-"+y, ad: y+" GİB gelir vergisi tarifesi", gruplar:[vergi,is,kira,ticaret],
    adres: gib+encodeURIComponent("arsiv/yardim-kaynaklar/yararli-bilgiler/gelir-vergisi-tarifeleri/gelir-vergisi-tarifesi-"+y+".pdf"),
  }))];
  for (let i = 0; i < documents.length; i += 5) {
    await Promise.all(documents.slice(i,i+5).map(async doc => {
      const { tablo, ad, adres, gruplar } = doc;
      const prior = once[tablo]?.adres === adres ? once[tablo] : {};
      const base = { ...prior, tablo, ad, adres, gruplar, kabul: prior.kabul ?? "" };
      try {
        const headers = {};
        if (prior.etag && prior.surum) headers["if-none-match"] = prior.etag;
        else if (prior.modified && prior.surum) headers["if-modified-since"] = prior.modified;
        const response = await getir(adres,{headers, redirect:"error",signal:AbortSignal.timeout(8000)});
        if (response.status === 304 && prior.surum && Object.keys(headers).length) {
          result[tablo] = { ...base, hata:false };
          return;
        }
        const surum = await pdfOzeti(response);
        result[tablo] = { ...base, surum, etag:response.headers.get("etag"), modified:response.headers.get("last-modified"), pasaj: ad+" · PDF SHA-256 "+surum, hata:false };
      } catch { result[tablo] = { ...base, hata:true }; }
    }));
  }
  return result;
}

// 2026 GVK art.103. A replaced PDF always returns to legal review, including corrections in the same year.
export function gibTarifeOnerileri(document) {
  if (!document || document.hata || document.tablo !== "gib-tarife-2026" ||
      document.surum !== "b2cd8895fbdaaee471f305d4457d39704bd982db034a36fe0eb0ec42c5d3a6ef") return [];
  const proposals = [];
  for (const tablo of ["gelir-vergisi","gelir-vergisi-ucret-disi"]) {
    const bounds = [190000,400000,tablo === "gelir-vergisi" ? 1500000 : 1000000,5300000];
    const add = (alan,b) => proposals.push({tablo,alan,b,a:"2026-01-01",kaynak:"GİB · "+document.adres+" · "+document.surum});
    bounds.forEach((n,i) => add((i+1)+". dilim üst sınırı",n));
    [15,20,27,35,40].forEach((n,i) => add((i+1)+". dilim oranı",n));
  }
  return proposals;
}
