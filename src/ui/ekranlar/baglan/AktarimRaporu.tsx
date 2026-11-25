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

interface Alt {
  baslik: string;
  satirlar: string[];
  /** The distinct values of a kind of question with their rows, most frequent first: a person decides per value. */
  degerler?: { deger: string; satirlar: string[] }[];
}

interface Grup {
  anahtar: string;
  baslik: string;
  /** One part per kind (of rule, of question); a group with a single part has none. */
  alt: Alt[];
  satirlar: string[];
  toplam: number;
}

/** The rules of the corrections in the lawyer's words. */
const KURAL_ADI: Readonly<Record<string, string>> = {
  sorumlu: "Kişinin ekip kısa adı",
  taraf: "Ad / unvan",
  kisi: "Kişi adı",
  mahkeme: "Mahkeme",
  esas: "Esas no",
  konu: "Dava konusu",
  metin: "Metin",
  bosluk: "Boşluk",
  liste: "Listedeki yazılış",
  telefon: "Telefon",
  eposta: "E-posta",
  muvekkilTur: "Müvekkil türü",
  muvekkilDurum: "Müvekkil durumu",
  dosyaDurum: "Dosya durumu",
  vergiNo: "Vergi / kimlik no",
  muvekkilAdindan: "Adından müvekkile bağlandı",
  numaraUretildi: "Numarası olmayan satıra numara verildi",
  kimlik: "Numaradaki karakter düzeltildi",
};
const kuralAdi = (k: string): string => KURAL_ADI[k] ?? k;

function grupla<T>(liste: readonly T[], anahtar: (x: T) => string, satir: (x: T) => string): Alt[] {
  const m = new Map<string, string[]>();
  for (const x of liste) m.set(anahtar(x), [...(m.get(anahtar(x)) ?? []), satir(x)]);
  return [...m.entries()].map(([baslik, satirlar]) => ({ baslik, satirlar })).sort((x, y) => y.satirlar.length - x.satirlar.length || x.baslik.localeCompare(y.baslik, "tr"));
}

function gruplar(s: AktarimSonucu): Grup[] {
  const r = s.rapor;
  const degisiklikler: { k: string; satir: string }[] = [];
  const sorular: { k: string; deger: string; satir: string }[] = [];
  for (const [k, g] of Object.entries(r.koleksiyonlar)) {
    for (const d of g.degisiklikler) degisiklikler.push({ k: kuralAdi(d.kural), satir: `${ad(k)} ${d.id} · ${d.alan}: ${d.eski === "" ? "(boş)" : d.eski} → ${d.yeni}` });
    for (const q of g.sorular) sorular.push({ k: q.tur, deger: q.deger, satir: `${ad(k)} ${q.id} · ${q.alan}: ${q.deger} — ${q.soru}${q.oneri ? ` Önerilen ayrı adlar: ${q.oneri.join(" · ")}` : ""}` });
  }
  const kopuk = r.kopukBaglantilar.map((b) => `${ad(b.koleksiyon)} ${b.id} · ${b.alan} → ${b.hedef}: böyle bir kayıt yok${b.silinmis ? " (silinmiş numara)" : ""}`);
  const yinelenen = [
    ...r.yinelenenler.map((y) => `${ad(y.koleksiyon)} ${y.id}: ${y.kaynaklar.map((k) => `${k.sekme} satır ${k.satir}`).join(", ")} — ${y.ayniIcerik ? "aynı içerik, ilki alındı" : "içerik farklı, ilki alındı"}`),
    ...r.kimlikCakismalari.map((c) => `${ad(c.koleksiyon)} ${c.id}: cihaz etiketi atılınca iki numara aynı olacaktı; ${c.yeniler.join(", ")} olarak alındı`),
  ];
  const atlanan = r.atlananlar.map((a) => `${ad(a.koleksiyon)} · ${a.kaynak.sekme}${a.kaynak.satir ? ` satır ${a.kaynak.satir}` : ""}: ${a.neden}`);
  const bolunmus = (anahtar: string, baslik: string, l: { k: string; deger?: string; satir: string }[]): Grup => {
    const alt: Alt[] = grupla(l, (x) => x.k, (x) => x.satir);
    for (const a of alt) {
      const kind = l.filter((x) => x.k === a.baslik);
      if (kind.some((x) => x.deger !== undefined)) a.degerler = grupla(kind, (x) => x.deger ?? "", (x) => x.satir).map((d) => ({ deger: d.baslik, satirlar: d.satirlar }));
    }
    return { anahtar, baslik, alt, satirlar: [], toplam: l.length };
  };
  const duz = (anahtar: string, baslik: string, satirlar: string[]): Grup => ({ anahtar, baslik, alt: [], satirlar, toplam: satirlar.length });
  const kismi = r.kismiEslesmeler.map((e) => `${e.ad} → ${e.muvekkil} ${e.muvekkilAdi}: ${e.sayi} satır`);
  const yazanlar = r.ekipDisiYazanlar.map((y) => `${y.deger}: ${y.sayi}`);
  const topla = (l: { sayi: number }[]): number => l.reduce((t, x) => t + x.sayi, 0);
  return [
    bolunmus("degisiklik", "Düzeltilen değerler", degisiklikler),
    bolunmus("soru", "Karar bekleyenler", sorular),
    { ...duz("kismi", "Ada göre bağlanan (onaylayın)", kismi), toplam: topla(r.kismiEslesmeler) },
    { ...duz("yazan", "Ekip dışı yazan (program, dönüşüm, eski kullanıcı)", yazanlar), toplam: topla(r.ekipDisiYazanlar) },
    duz("kopuk", "Kopuk bağlantılar", kopuk),
    duz("yinelenen", "Yinelenen / çakışan numaralar", yinelenen),
    duz("atlanan", "Atlanan satırlar", atlanan),
  ];
}

function Satirlar({ etiket, satirlar }: { etiket: string; satirlar: string[] }) {
  return (
    <>
      <ul className="set-list" aria-label={etiket}>
        {satirlar.slice(0, RAPOR_SATIRI).map((x, i) => <li key={i} className="small">{x}</li>)}
      </ul>
      {satirlar.length > RAPOR_SATIRI ? <p className="small muted">İlk {RAPOR_SATIRI} satır gösterildi; tamamı “Raporu indir” dosyasında.</p> : null}
    </>
  );
}

function DegerGrup({ ust, d }: { ust: string; d: { deger: string; satirlar: string[] } }) {
  const [acik, setAcik] = useState(false);
  const kimlik = useId();
  return (
    <li className="small">
      <span>{d.deger || "(boş)"}: {d.satirlar.length} satır</span>{" "}
      <button type="button" className="btn ghost sm" aria-label={`${acik ? "Gizle" : "Göster"} ${ust}: ${d.deger}`} aria-expanded={acik} aria-controls={kimlik} onClick={() => setAcik((v) => !v)}>
        {acik ? "Gizle" : "Göster"}
      </button>
      {acik ? <div id={kimlik}><Satirlar etiket={`${ust}: ${d.deger}`} satirlar={d.satirlar} /></div> : null}
    </li>
  );
}

function AltGrup({ ust, a }: { ust: string; a: Alt }) {
  const [acik, setAcik] = useState(false);
  const kimlik = useId();
  return (
    <li className="small">
      <span>{a.baslik}: {a.satirlar.length}</span>{" "}
      <button type="button" className="btn ghost sm" aria-label={`${acik ? "Gizle" : "Göster"} ${ust}: ${a.baslik}`} aria-expanded={acik} aria-controls={kimlik} onClick={() => setAcik((v) => !v)}>
        {acik ? "Gizle" : "Göster"}
      </button>
      {acik ? (
        <div id={kimlik}>
          {a.degerler ? (
            <ul className="set-list" aria-label={`${ust}: ${a.baslik}: değerler`}>
              {a.degerler.map((d) => <DegerGrup key={d.deger} ust={`${ust}: ${a.baslik}`} d={d} />)}
            </ul>
          ) : (
            <Satirlar etiket={`${ust}: ${a.baslik}`} satirlar={a.satirlar} />
          )}
        </div>
      ) : null}
    </li>
  );
}

function RaporGrubu({ g }: { g: Grup }) {
  const [acik, setAcik] = useState(false);
  const kimlik = useId();
  const ozet = g.alt.map((x) => `${x.baslik}: ${x.satirlar.length}`).join(" · ");
  return (
    <li className="set-row stack">
      <div className="set-l">
        <span className="set-n">{g.baslik}</span>
        <span className="set-status">{g.toplam}</span>
        {g.toplam > 0 ? (
          <button type="button" className="btn ghost sm" aria-label={`${acik ? "Gizle" : "Göster"} ${g.baslik}`} aria-expanded={acik} aria-controls={kimlik} onClick={() => setAcik((v) => !v)}>
            {acik ? "Gizle" : "Göster"}
          </button>
        ) : null}
      </div>
      {ozet ? <div className="set-desc">{ozet}</div> : null}
      {acik ? (
        <div id={kimlik}>
          {g.alt.length > 0 ? (
            <ul className="set-list" aria-label={`${g.baslik}: türler`}>
              {g.alt.map((a) => <AltGrup key={a.baslik} ust={g.baslik} a={a} />)}
            </ul>
          ) : (
            <Satirlar etiket={g.baslik} satirlar={g.satirlar} />
          )}
        </div>
      ) : null}
    </li>
  );
}

/** "Biçim çevirileri": the storage forms that are not corrections, with their counts by kind. */
function bicimOzeti(s: AktarimSonucu): { toplam: number; metin: string } {
  const sayac = new Map<string, number>();
  for (const [k, n] of Object.entries(s.rapor.bicimCevirileri)) sayac.set(k, (sayac.get(k) ?? 0) + n);
  for (const [k, n] of Object.entries(s.rapor.donusumler)) sayac.set(k, (sayac.get(k) ?? 0) + n);
  const l = [...sayac.entries()].sort((x, y) => y[1] - x[1]);
  return { toplam: l.reduce((t, [, n]) => t + n, 0), metin: l.map(([k, n]) => `${k} ${n}`).join(" · ") };
}

/** The cleaning report of the preview: totals that open to their first 50 lines, and the three short lists of §8.1. */
export function AktarimRaporu({ sonuc }: { sonuc: AktarimSonucu }) {
  const k = sonuc.kisaListeler;
  const bicim = bicimOzeti(sonuc);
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
      <p className="small muted">Bağlı dosyalar: numarayla {sonuc.rapor.bagliOzeti.numara} · mahkeme ve esasla {sonuc.rapor.bagliOzeti.mahkemeEsas} · yalnız esasla {sonuc.rapor.bagliOzeti.esas} · metin olarak kalan {sonuc.rapor.bagliOzeti.metin}.</p>
      <p className="small muted">Biçim çevirileri: {bicim.toplam} (tarih, tutar, Drive bağlantısı gibi yalnız saklama biçimi değişenler; düzeltme sayılmaz{bicim.metin ? ` — ${bicim.metin}` : ""}).</p>
      {sonuc.rapor.okunmayanSekmeler.length > 0 ? <p className="small muted">Aktarılmayan sekme: {sonuc.rapor.okunmayanSekmeler.length} (yıl tabloları ve yardımcı görünümler; veritabanında sorgudan çıkar).</p> : null}
      {sonuc.rapor.bosKoleksiyonlar.length > 0 ? (
        <>
          <p className="small"><strong>Boş gelen türler</strong> ({sonuc.rapor.bosKoleksiyonlar.length})</p>
          <ul className="set-list" aria-label="Boş gelen türler">
            {sonuc.rapor.bosKoleksiyonlar.map((b) => <li key={b.koleksiyon} className="small">{ad(b.koleksiyon)}: {b.neden}</li>)}
          </ul>
        </>
      ) : null}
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
