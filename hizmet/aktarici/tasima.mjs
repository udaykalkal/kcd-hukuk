// The one-time move of the office's records from the database folder `ortam/deneme` to `ortam/canli` (docs/BAKIM.md §9a).
// Documents are copied exactly as they lie. Nothing is removed anywhere, and a document already in the target is never
// overwritten: each write says "only if it is not there yet". It runs only while maintenance is on, so nothing changes
// under it, and it counts as done only after the target was read back and found equal.

/** The four parts of a folder. The status part comes last: it holds the version counter the program reads first. */
export const TASINAN = ["tablo", "tabloDosya", "gecmis", "tabloDurum"];
const PARTI = 300;
const PARTI_BAYT = 4_000_000;

/** A document's fields written one way, whatever order the database answered them in. */
const duz = (v) => (Array.isArray(v) ? `[${v.map(duz).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${duz(v[k])}`).join(",")}}` : JSON.stringify(v));

export function ortamTasima({ kapi, kaynak = "deneme", hedef = "canli" }) {
  const dur = (kod) => ({ ok: false, kod });

  /** Every document of one part of a folder, id → fields. The maintenance note stays where it is. */
  async function liste(ortam, ad) {
    const cikti = new Map();
    let sayfa = "";
    do {
      const s = await kapi.belge(`ortam/${ortam}/${ad}?pageSize=100${sayfa ? `&pageToken=${encodeURIComponent(sayfa)}` : ""}`);
      if (!s.ok) throw dur(s.kod);
      if (s.yok) break;
      for (const b of s.belge.documents ?? []) cikti.set(b.name.slice(b.name.lastIndexOf("/") + 1), b.fields ?? {});
      sayfa = s.belge.nextPageToken ?? "";
    } while (sayfa);
    if (ad === "tabloDurum") cikti.delete("bakim");
    return cikti;
  }

  /** What the target still lacks; refuses when it holds anything that is not an exact copy of the source. */
  async function eksikler() {
    const sayilar = {};
    const eksik = [];
    for (const ad of TASINAN) {
      const [k, h] = [await liste(kaynak, ad), await liste(hedef, ad)];
      for (const [id, alan] of h) if (!k.has(id) || duz(k.get(id)) !== duz(alan)) throw dur("hedef_dolu");
      for (const [id, alan] of k) if (!h.has(id)) eksik.push({ ad, id, alan });
      sayilar[ad] = k.size;
    }
    return { sayilar, eksik };
  }

  async function yaz(parti) {
    if (!parti.length) return;
    const y = await kapi.yazdir((kok) => parti.map(({ ad, id, alan }) => ({ update: { name: `${kok}/ortam/${hedef}/${ad}/${id}`, fields: alan }, currentDocument: { exists: false } })));
    if (!y.ok) throw dur(y.kod);
  }

  return {
    async kopyala() {
      try {
        const bakim = await kapi.belge(`ortam/${kaynak}/tabloDurum/bakim`);
        if (!bakim.ok) return dur(bakim.kod);
        if (bakim.yok || bakim.belge.fields?.acik?.booleanValue !== true) return dur("bakim_gerekli");
        const { sayilar, eksik } = await eksikler();
        if (!sayilar.tablo || !sayilar.tabloDosya) return dur("kaynak_bos");
        // the version counter goes alone and last: until it is there the new folder reads as unfinished
        const sayac = eksik.filter((x) => x.ad === "tabloDurum" && x.id === "surum");
        let parti = [];
        let bayt = 0;
        for (const x of eksik.filter((x) => !sayac.includes(x))) {
          const boy = Buffer.byteLength(JSON.stringify(x.alan)) + 400;
          if (parti.length && (parti.length >= PARTI || bayt + boy > PARTI_BAYT)) {
            await yaz(parti);
            [parti, bayt] = [[], 0];
          }
          parti.push(x);
          bayt += boy;
        }
        await yaz(parti);
        await yaz(sayac);
        const sonra = await eksikler();
        if (sonra.eksik.length) return dur("dogrulanamadi");
        return { ok: true, sayilar: sonra.sayilar, yazilan: eksik.length };
      } catch (e) {
        if (e && e.ok === false) return e;
        throw e;
      }
    },
  };
}
