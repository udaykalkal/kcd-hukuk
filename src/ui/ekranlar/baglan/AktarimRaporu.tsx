import { useId, useState } from "react";
import type { AktarimSonucu } from "../../../servis/aktarim";

/** The collections in the lawyer's words. */
export const KOLEKSIYON_ADI: Readonly<Record<string, string>> = {
  muvekkiller: "Müvekkiller",
  dosyalar: "Dosyalar",
  durusmalar: "Duruşmalar",
  gorevler: "Görevler ve toplantılar",
  notlar: "Notlar",
  sureler: "Süreler",
  tebligatlar: "Tebligatlar",
  ozetler: "Özetler",
  emsaller: "Emsaller",
  belgeKayitlari: "Belge kayıtları",
  yazismalar: "Yazışmalar",
  etkinlikler: "Etkinlikler",
  hatalar: "Hata kayıtları",
  silinenler: "Silinenler",
  anlasmalar: "Anlaşmalar",
  taksitler: "Taksitler",
  tahsilatlar: "Tahsilatlar",
  masraflar: "Masraflar",
  burolar: "Bürolar",
  kisiler: "Kişiler",
  ayarlar: "Ayarlar",
  sayaclar: "Sayaçlar",
};
const ad = (k: string): string => KOLEKSIYON_ADI[k] ?? k;

/** How many lines of a report group are shown when it is opened; the whole report is in the file. */
export const RAPOR_SATIRI = 50;

interface Grup {
  anahtar: string;
  baslik: string;
  satirlar: string[];
}

function gruplar(s: AktarimSonucu): Grup[] {
  const r = s.rapor;
  const degisiklikler: string[] = [];
  const sorular: string[] = [];
  for (const [k, g] of Object.entries(r.koleksiyonlar)) {
    for (const d of g.degisiklikler) degisiklikler.push(`${ad(k)} ${d.id} · ${d.alan}: ${d.eski} → ${d.yeni} (${d.kural})`);
    for (const q of g.sorular) sorular.push(`${ad(k)} ${q.id} · ${q.alan}: ${q.deger} — ${q.soru}${q.oneri ? ` Önerilen ayrı adlar: ${q.oneri.join(" · ")}` : ""}`);
  }
  const kopuk = r.kopukBaglantilar.map((b) => `${ad(b.koleksiyon)} ${b.id} · ${b.alan} → ${b.hedef}: böyle bir kayıt yok${b.silinmis ? " (silinmiş numara)" : ""}`);
  const yinelenen = [
    ...r.yinelenenler.map((y) => `${ad(y.koleksiyon)} ${y.id}: ${y.kaynaklar.map((k) => `${k.sekme} satır ${k.satir}`).join(", ")} — ${y.ayniIcerik ? "aynı içerik, ilki alındı" : "içerik farklı, ilki alındı"}`),
    ...r.kimlikCakismalari.map((c) => `${ad(c.koleksiyon)} ${c.id}: cihaz etiketi atılınca iki numara aynı olacaktı; ${c.yeniler.join(", ")} olarak alındı`),
  ];
  const atlanan = r.atlananlar.map((a) => `${ad(a.koleksiyon)} · ${a.kaynak.sekme}${a.kaynak.satir ? ` satır ${a.kaynak.satir}` : ""}: ${a.neden}`);
  return [
    { anahtar: "degisiklik", baslik: "Düzeltilen değerler", satirlar: degisiklikler },
    { anahtar: "soru", baslik: "Karar bekleyenler", satirlar: sorular },
    { anahtar: "kopuk", baslik: "Kopuk bağlantılar", satirlar: kopuk },
    { anahtar: "yinelenen", baslik: "Yinelenen / çakışan numaralar", satirlar: yinelenen },
    { anahtar: "atlanan", baslik: "Atlanan satırlar", satirlar: atlanan },
  ];
}

function RaporGrubu({ g }: { g: Grup }) {
  const [acik, setAcik] = useState(false);
  const kimlik = useId();
  return (
    <li className="set-row stack">
      <div className="set-l">
        <span className="set-n">{g.baslik}</span>
        <span className="set-status">{g.satirlar.length}</span>
        {g.satirlar.length > 0 ? (
          <button type="button" className="btn ghost sm" aria-label={`${acik ? "Gizle" : "Göster"} ${g.baslik}`} aria-expanded={acik} aria-controls={kimlik} onClick={() => setAcik((v) => !v)}>
            {acik ? "Gizle" : "Göster"}
          </button>
        ) : null}
      </div>
      {acik ? (
        <div id={kimlik}>
          <ul className="set-list" aria-label={g.baslik}>
            {g.satirlar.slice(0, RAPOR_SATIRI).map((s, i) => <li key={i} className="small">{s}</li>)}
          </ul>
          {g.satirlar.length > RAPOR_SATIRI ? <p className="small muted">İlk {RAPOR_SATIRI} satır gösterildi; tamamı “Raporu indir” dosyasında.</p> : null}
        </div>
      ) : null}
    </li>
  );
}

/** The cleaning report of the preview: totals that open to their first 50 lines, and the three short lists of §8.1. */
export function AktarimRaporu({ sonuc }: { sonuc: AktarimSonucu }) {
  const k = sonuc.kisaListeler;
  const listeler = [
    { baslik: "Süresi son 30 günde dolmuş, hâlâ açık süreler", satirlar: k.sureler },
    { baslik: "Günü son 14 günde geçmiş, hâlâ açık görevler", satirlar: k.gorevler },
    { baslik: "Son 14 günde yapılmış, sonucu girilmemiş duruşmalar", satirlar: k.durusmalar },
  ];
  return (
    <>
      <h3 className="card-t">Temizlik raporu</h3>
      <ul className="set-list" aria-label="Rapor özeti">
        {gruplar(sonuc).map((g) => <RaporGrubu key={g.anahtar} g={g} />)}
      </ul>
      {sonuc.rapor.okunmayanSekmeler.length > 0 ? <p className="small muted">Aktarılmayan sekme: {sonuc.rapor.okunmayanSekmeler.length} (yıl tabloları ve yardımcı görünümler; veritabanında sorgudan çıkar).</p> : null}
      <h3 className="card-t">Devir günü kısa listeleri</h3>
      <p className="small muted">Geçmişe atılan işler arasında canlı bir yükümlülük kalmasın diye: bunlara bir göz atın.</p>
      {listeler.map((l) => (
        <div key={l.baslik}>
          <p className="small"><strong>{l.baslik}</strong> ({l.satirlar.length})</p>
          {l.satirlar.length === 0 ? (
            <p className="small muted">Yok.</p>
          ) : (
            <ul className="set-list" aria-label={l.baslik}>
              {l.satirlar.map((s) => (
                <li key={s.id} className="small">{s.id} · {s.gun}{s.ozet ? ` · ${s.ozet}` : ""}{s.dosya ? ` · ${s.dosya}` : ""}{s.sorumlu ? ` · ${s.sorumlu}` : ""}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </>
  );
}
