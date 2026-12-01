// A stand-in for Google's identity server and Firestore (REST), for tests only: documents in memory, commits with
// preconditions (`currentDocument.updateTime` / `exists`), `increment` transforms, collection listing with pages.
// Not copied into the service image (the Dockerfile names its files one by one).

const KOK = "projects/kcd-proje/databases/(default)/documents";

export function firestoreSahte({ kimlikVar = true, sayfa = 300 } = {}) {
  const belgeler = new Map(); // full document name → { fields, updateTime }
  const istekler = [];
  let tik = 0;
  const zaman = () => new Date(1_700_000_000_000 + ++tik * 1000).toISOString();
  const cevap = (durum, govde) => ({ status: durum, text: async () => (typeof govde === "string" ? govde : JSON.stringify(govde)), json: async () => govde });
  const hook = { once: null };

  const uygula = (writes) => {
    const sonuc = [];
    for (const w of writes) {
      if (w.delete) {
        belgeler.delete(w.delete);
        sonuc.push({ updateTime: zaman() });
      } else if (w.update && w.updateMask) {
        // a masked update changes only the listed fields and leaves the others (and creates the document when it is missing)
        const t = zaman();
        const b = belgeler.get(w.update.name) ?? { fields: {}, updateTime: "" };
        for (const yol of w.updateMask.fieldPaths) b.fields[yol] = w.update.fields?.[yol];
        b.updateTime = t;
        belgeler.set(w.update.name, b);
        sonuc.push({ updateTime: t });
      } else if (w.update) {
        const t = zaman();
        belgeler.set(w.update.name, { fields: w.update.fields ?? {}, updateTime: t });
        sonuc.push({ updateTime: t });
      } else if (w.transform) {
        const ad = w.transform.document;
        const b = belgeler.get(ad) ?? { fields: {}, updateTime: "" };
        for (const f of w.transform.fieldTransforms) {
          const eski = Number(b.fields[f.fieldPath]?.integerValue ?? 0);
          b.fields[f.fieldPath] = { integerValue: String(eski + Number(f.increment.integerValue)) };
        }
        b.updateTime = zaman();
        belgeler.set(ad, b);
        sonuc.push({ updateTime: b.updateTime });
      } else throw new Error("bilinmeyen yazma");
    }
    return sonuc;
  };

  const getir = async (adres, init = {}) => {
    const yontem = init.method ?? "GET";
    const govde = init.body ? JSON.parse(init.body) : undefined;
    istekler.push({ adres, yontem, govde });
    if (adres.startsWith("http://metadata.google.internal/")) {
      if (!kimlikVar) throw new Error("ENOTFOUND");
      return adres.endsWith("/token") ? cevap(200, JSON.stringify({ access_token: "hizmet-jetonu" })) : cevap(200, "kcd-proje");
    }
    if (adres.endsWith(":commit")) {
      if (hook.once) {
        const is = hook.once;
        hook.once = null;
        await is(govde.writes);
      }
      for (const w of govde.writes) {
        const ad = w.update?.name ?? w.transform?.document ?? w.delete;
        const var_ = belgeler.get(ad);
        const kosul = w.currentDocument;
        if (kosul && ((kosul.exists === false && var_) || (kosul.updateTime && (!var_ || var_.updateTime !== kosul.updateTime)))) return cevap(400, { error: { status: "FAILED_PRECONDITION" } });
      }
      return cevap(200, { writeResults: uygula(govde.writes) });
    }
    const m = adres.match(/\/documents\/([^?]+)(?:\?(.*))?$/);
    if (!m) return cevap(404, {});
    const yol = decodeURIComponent(m[1]);
    const ad = `${KOK}/${yol}`;
    const parcalar = yol.split("/");
    if (parcalar.length % 2 === 0) {
      const b = belgeler.get(ad);
      return b ? cevap(200, { name: ad, fields: b.fields, updateTime: b.updateTime }) : cevap(404, {});
    }
    // a collection: its direct children, in pages
    const sorgu = new URLSearchParams(m[2] ?? "");
    const hepsi = [...belgeler.entries()].filter(([n]) => n.startsWith(`${ad}/`) && !n.slice(ad.length + 1).includes("/")).sort(([a], [b]) => (a < b ? -1 : 1));
    if (hepsi.length === 0) return cevap(200, {});
    const bas = Number(sorgu.get("pageToken") ?? 0);
    const dilim = hepsi.slice(bas, bas + sayfa);
    return cevap(200, { documents: dilim.map(([n, b]) => ({ name: n, fields: b.fields, updateTime: b.updateTime })), ...(bas + sayfa < hepsi.length ? { nextPageToken: String(bas + sayfa) } : {}) });
  };

  return {
    getir,
    istekler,
    belgeler,
    hook,
    kok: KOK,
    /** Commits that left (not the reads). */
    commitler: () => istekler.filter((i) => i.adres.endsWith(":commit")),
    /** Documents under `ortam/<ortam>/<koleksiyon>`, by id. */
    koleksiyon: (ortam, ad) => [...belgeler.entries()].filter(([n]) => n.startsWith(`${KOK}/ortam/${ortam}/${ad}/`)).map(([n, b]) => [n.slice(n.lastIndexOf("/") + 1), b.fields]),
  };
}
