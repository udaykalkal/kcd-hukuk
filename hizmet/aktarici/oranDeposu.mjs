import { createHash } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";

/** Source snapshots and review decisions share a Firestore commit with a version precondition.
 * The table writer remains the sole way of activating a financial figure.
 */
export function oranDeposu(db, ortam) {
  if (!["canli", "deneme"].includes(ortam)) throw Error("Oran ortamı geçersiz");
  const yol = "ortam/" + ortam + "/oranIzleme/durum";
  const parcaYolu = (i) => yol + "/parcalar/" + i;
  const ozet = (b) => createHash("sha256").update(b).digest("hex");
  return {
    async oku() {
      for (let deneme = 0; deneme < 2; deneme++) {
        const kayit = await db.belge(yol);
        if (!kayit.ok) throw Error("Oran kaydı okunamadı");
        if (kayit.yok) return { zaman: null, veri: null };
        const alan = kayit.belge.fields,
          adet = Number(alan?.adet?.integerValue);
        if (!Number.isInteger(adet) || adet < 1 || adet > 16) throw Error("Oran kaydı geçersiz");
        const kayitlar = await Promise.all(Array.from({ length: adet }, (_, i) => db.belge(parcaYolu(i))));
        const parcalar = kayitlar.map((k) => k.belge?.fields?.veri?.bytesValue);
        if (parcalar.every((p) => typeof p === "string")) {
          const b = Buffer.concat(parcalar.map((p) => Buffer.from(p, "base64")));
          if (ozet(b) === alan.ozet?.stringValue)
            return {
              zaman: kayit.belge.updateTime,
              veri: JSON.parse(gunzipSync(b, { maxOutputLength: 96 * 1024 * 1024 }).toString("utf8")),
            };
        }
      }
      throw Error("Oran kaydı okunurken değişti");
    },
    async yaz(veri, zaman) {
      const b = gzipSync(Buffer.from(JSON.stringify(veri))),
        parcalar = [];
      for (let i = 0; i < b.length; i += 300000) parcalar.push(b.subarray(i, i + 300000));
      if (parcalar.length > 16) throw Error("Oran izleme kaydı arşivlenmeli");
      const sonuc = await db.yazdir((kok) => [
        {
          update: {
            name: kok + "/" + yol,
            fields: { adet: { integerValue: String(parcalar.length) }, ozet: { stringValue: ozet(b) } },
          },
          currentDocument: zaman ? { updateTime: zaman } : { exists: false },
        },
        ...parcalar.map((p, i) => ({
          update: { name: kok + "/" + parcaYolu(i), fields: { veri: { bytesValue: p.toString("base64") } } },
        })),
      ]);
      if (!sonuc.ok || !sonuc.sonuclar?.[0]?.updateTime)
        throw Error("Oran inceleme kaydı yazılamadı veya başka biri değiştirdi");
      return sonuc.sonuclar[0].updateTime;
    },
  };
}
