import { useMemo, useState } from "react";
import { gunMetni } from "../../../cekirdek/tarih";
import type { AktarimSonucu } from "../../../servis/aktarim";
import { Bolum, ListeSatiri, RakamKarti, RakamKutusu, SayfaliListe, Tablo } from "../../ds";
import { KararGruplari, type KararSatiri } from "./KararGruplari";
import { trKarsilastir } from "../../../cekirdek/sirala";

/** The collections in the lawyer's words. */
export const KOLEKSIYON_ADI: Readonly<Record<string, string>> = {
  muvekkiller: "Müvekkiller",
  muvekkilOzetleri: "Müvekkil özetleri",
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
export const ad = (k: string): string => KOLEKSIYON_ADI[k] ?? k;
const say = (n: number): string => n.toLocaleString("tr-TR");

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

/** The storage-form conversions in the lawyer's words (the report counts them under the program's own keys). */
const BICIM_ADI: Readonly<Record<string, string>> = {
  bag: "bağlantı",
  secim: "seçim",
  sayi: "sayı",
  evetHayir: "evet / hayır",
  paraBirimi: "para birimi",
  para: "tutar",
  saat: "saat",
  tarih: "tarih",
  tarihSaat: "tarih ve saat",
  drive: "Drive bağlantısı",
  kayitNo: "kayıt numarası",
};

/** "Biçim çevirileri": the storage forms that are not corrections, with their counts by kind in words. */
export function bicimOzeti(s: AktarimSonucu): { toplam: number; metin: string } {
  const sayac = new Map<string, number>();
  for (const [k, n] of Object.entries(s.rapor.bicimCevirileri)) sayac.set(k, (sayac.get(k) ?? 0) + n);
  for (const [k, n] of Object.entries(s.rapor.donusumler)) sayac.set(k, (sayac.get(k) ?? 0) + n);
  const l = [...sayac.entries()].sort((x, y) => y[1] - x[1]);
  return { toplam: l.reduce((t, [, n]) => t + n, 0), metin: l.map(([k, n]) => `${BICIM_ADI[k] ?? k} ${say(n)}`).join(" · ") };
}

/** Everything the report says, as lines a tab can list. */
function satirlar(s: AktarimSonucu) {
  const r = s.rapor;
  const degisiklikler: { tur: string; metin: string }[] = [];
  const sorular: KararSatiri[] = [];
  for (const [k, g] of Object.entries(r.koleksiyonlar)) {
    for (const d of g.degisiklikler) degisiklikler.push({ tur: kuralAdi(d.kural), metin: `${ad(k)} ${d.id} · ${d.alan}: ${d.eski === "" ? "(boş)" : d.eski} → ${d.yeni}` });
    for (const q of g.sorular) sorular.push({ tur: q.tur, deger: q.deger, metin: `${ad(k)} ${q.id} · ${q.alan}: ${q.deger} — ${q.soru}${q.oneri ? ` Önerilen ayrı adlar: ${q.oneri.join(" · ")}` : ""}` });
  }
  const kopuk = r.kopukBaglantilar.map((b) => `${ad(b.koleksiyon)} ${b.id} · ${b.alan} → ${b.hedef}: böyle bir kayıt yok${b.silinmis ? " (silinmiş numara)" : ""}`);
  const yinelenen = [
    ...r.yinelenenler.map((y) => `${ad(y.koleksiyon)} ${y.id}: ${y.kaynaklar.map((k) => `${k.sekme} satır ${k.satir}`).join(", ")} — ${y.ayniIcerik ? "aynı içerik, ilki alındı" : "içerik farklı, ilki alındı"}`),
    ...r.kimlikCakismalari.map((c) => `${ad(c.koleksiyon)} ${c.id}: cihaz etiketi atılınca iki numara aynı olacaktı; ${c.yeniler.join(", ")} olarak alındı`),
  ];
  const atlanan = r.atlananlar.map((a) => `${ad(a.koleksiyon)} · ${a.kaynak.sekme}${a.kaynak.satir ? ` satır ${a.kaynak.satir}` : ""}: ${a.neden}`);
  return { degisiklikler, sorular, kopuk, yinelenen, atlanan };
}

const topla = (l: { sayi: number }[]): number => l.reduce((t, x) => t + x.sayi, 0);

/** The numbers of the report that matter most, in the order a person reads them. */
export function ozetSayilari(s: AktarimSonucu) {
  const l = satirlar(s);
  return { degisiklik: l.degisiklikler.length, soru: l.sorular.length, kismi: topla(s.rapor.kismiEslesmeler), cift: s.rapor.olasiCiftMuvekkiller.length, yazan: topla(s.rapor.ekipDisiYazanlar), kopuk: l.kopuk.length, yinelenen: l.yinelenen.length, atlanan: l.atlanan.length };
}

/** "Özet": the counts per kind as a compact table, the five totals, what came empty and the storage forms in one line. */
export function OzetSekmesi({ sonuc, sayilar }: { sonuc: AktarimSonucu; sayilar: { koleksiyonlar: Record<string, number> } }) {
  const o = ozetSayilari(sonuc);
  const bicim = bicimOzeti(sonuc);
  const r = sonuc.rapor;
  return (
    <div role="tabpanel" aria-label="Özet" className="ayar-sekme-g">
      <Tablo
        ad="rapor-tur"
        etiket="Türe göre kayıt sayısı"
        sinif="ayar-dar"
        satirlar={Object.entries(sayilar.koleksiyonlar)}
        anahtar={([k]) => k}
        sutunlar={[
          { id: "tur", baslik: "Tür", hucre: ([k]) => ad(k) },
          { id: "kayit", baslik: "Kayıt", sag: true, hucre: ([, n]) => say(n) },
          { id: "bagli", baslik: "Müvekkile bağlı", sag: true, hucre: ([k]) => { const b = r.baglanti[k]; return b ? `${say(b.bagli)} / ${say(b.toplam)}${b.eslesmemis ? ` · eşleşmemiş ${say(b.eslesmemis)}` : ""}` : "—"; } },
        ]}
      />
      <RakamKarti baslik="Özet">
        <RakamKutusu ad="düzeltilen" deger={say(o.degisiklik)} />
        <RakamKutusu ad="olduğu gibi bırakılan" deger={say(o.soru)} />
        <RakamKutusu ad="olası çift müvekkil" deger={say(o.cift)} />
        <RakamKutusu ad="ada göre bağlanan" deger={say(o.kismi)} />
        <RakamKutusu ad="ekip dışı yazan" deger={say(o.yazan)} />
        <RakamKutusu ad="kopuk bağlantı" deger={say(o.kopuk)} />
        <RakamKutusu ad="yinelenen" deger={say(o.yinelenen)} />
        <RakamKutusu ad="atlanan" deger={say(o.atlanan)} />
      </RakamKarti>
      {r.bosKoleksiyonlar.length > 0 ? (
        <Bolum baslik="Boş gelen türler" eylemler={<span className="lk-b">{r.bosKoleksiyonlar.length}</span>}>
          <ul className="lk-l" aria-label="Boş gelen türler">
            {r.bosKoleksiyonlar.map((b) => <ListeSatiri key={b.koleksiyon} ton="tas" baslik={ad(b.koleksiyon)} alt={b.neden} />)}
          </ul>
        </Bolum>
      ) : null}
      <Bolum baslik="Ayrıntılar">
        <p className="small muted">Bağlı dosyalar: numarayla {r.bagliOzeti.numara} · mahkeme ve esasla {r.bagliOzeti.mahkemeEsas} · yalnız esasla {r.bagliOzeti.esas} · metin olarak kalan {r.bagliOzeti.metin}.</p>
        <p className="small muted">Biçim çevirileri: {say(bicim.toplam)} (tarih, tutar, Drive bağlantısı gibi yalnız saklama biçimi değişenler; düzeltme sayılmaz{bicim.metin ? ` — ${bicim.metin}` : ""}).</p>
        {r.okunmayanSekmeler.length > 0 ? <p className="small muted">Aktarılmayan sekme: {r.okunmayanSekmeler.length} (yıl tabloları ve yardımcı görünümler; veritabanında sorgudan çıkar).</p> : null}
      </Bolum>
    </div>
  );
}

/** "Düzeltmeler": every corrected value old → new, filtered by the rule that made it. */
export function DuzeltmelerSekmesi({ sonuc }: { sonuc: AktarimSonucu }) {
  const l = useMemo(() => satirlar(sonuc).degisiklikler, [sonuc]);
  const [tur, setTur] = useState("");
  const turler = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of l) m.set(x.tur, (m.get(x.tur) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || trKarsilastir(a[0], b[0]));
  }, [l]);
  const gorunen = tur === "" ? l : l.filter((x) => x.tur === tur);
  return (
    <div role="tabpanel" aria-label="Düzeltmeler" className="ayar-sekme-g">
      <p className="small muted">Yazım kurallarının değiştirdiği değerler, eski → yeni. Yalnız saklama biçimi değişenler burada değil, Özet’te sayılır.</p>
      {l.length === 0 ? <p className="small muted">Düzeltilen değer yok.</p> : (
        <>
          <label className="small" htmlFor="ak-duz-tur">Tür</label>
          <select id="ak-duz-tur" className="select" value={tur} onChange={(e) => setTur(e.target.value)}>
            <option value="">Hepsi ({say(l.length)})</option>
            {turler.map(([t, n]) => <option key={t} value={t}>{t} ({say(n)})</option>)}
          </select>
          <SayfaliListe key={tur} etiket="Düzeltilen değerler" ogeler={gorunen} metin={(x) => x.metin} satirlar={(sayfa) => (
            <ul className="set-list" aria-label="Düzeltilen değerler">{sayfa.map((x, i) => <li key={i} className="small">{x.metin}</li>)}</ul>
          )} />
        </>
      )}
    </div>
  );
}

/** "Olduğu gibi bırakılanlar": what the rules cannot make certain is kept exactly as typed; by kind, then by value, then the lines. Nobody is asked. */
export function KararSekmesi({ sonuc }: { sonuc: AktarimSonucu }) {
  const sorular = useMemo(() => satirlar(sonuc).sorular, [sonuc]);
  return (
    <div role="tabpanel" aria-label="Olduğu gibi bırakılanlar" className="ayar-sekme-g">
      <p className="small muted">Kurallar bunları kesin bilemedi; yazıldığı gibi bırakıldı, hiçbir şey tahmin edilmedi ve kimseye sorulmuyor. Önce tür, sonra değer, sonra satırlar.</p>
      <KararGruplari etiket="Olduğu gibi bırakılanlar" sorular={sorular} />
    </div>
  );
}

/** "Olası çift müvekkil": the one list a person is shown. A merge is a decision about a client, so it is offered, never done. */
export function CiftSekmesi({ sonuc }: { sonuc: AktarimSonucu }) {
  const l = sonuc.rapor.olasiCiftMuvekkiller;
  const sebep = { etiket: "Bir etiket ikisine de uydu", ad: "Adları aynı ya da biri ötekiyle başlıyor", ikisi: "Etiket ve ad" } as const;
  return (
    <div role="tabpanel" aria-label="Olası çift müvekkil" className="ayar-sekme-g">
      <p className="small muted">Aynı müvekkil iki kayıtta olabilir. Birleştirmek müvekkil hakkında bir karardır: burada yalnız önerilir, kendiliğinden yapılmaz.</p>
      <SayfaliListe etiket="Olası çift müvekkil" ogeler={l} metin={(c) => `${c.muvekkiller.join(" ")} ${c.adlar.join(" ")} ${c.etiketler.map((e) => e.ad).join(" ")}`} bos="Olası çift müvekkil yok." satirlar={(sayfa) => (
        <Tablo
          ad="rapor-cift"
          etiket="Olası çift müvekkil"
          satirlar={sayfa}
          anahtar={(c) => c.muvekkiller.join("|")}
          sutunlar={[
            { id: "birinci", baslik: "Birinci kayıt", hucre: (c) => `${c.muvekkiller[0]} · ${c.adlar[0]}` },
            { id: "ikinci", baslik: "İkinci kayıt", hucre: (c) => `${c.muvekkiller[1]} · ${c.adlar[1]}` },
            { id: "neden", baslik: "Neden", hucre: (c) => sebep[c.sebep] },
            { id: "etiket", baslik: "Etiketler (satır)", hucre: (c) => c.etiketler.map((e) => `${e.ad} (${say(e.sayi)})`).join(", ") },
          ]}
        />
      )} />
    </div>
  );
}

/** "Denetimler": the checks the first load must pass, each with a tick or the difference; a finding that closes nothing is shown with a neutral "i". */
export function DenetimSekmesi({ sonuc, onEslesmemis }: { sonuc: AktarimSonucu; onEslesmemis?: () => void }) {
  const l = sonuc.rapor.denetimler;
  const basarisiz = l.filter((x) => !x.gecti && x.tur === "engel").length;
  const bilgi = l.filter((x) => !x.gecti && x.tur === "bilgi");
  const onarilan = sonuc.rapor.tarihiOnarilan;
  const lira = (t: Record<string, number>): string => Object.entries(t).map(([b, k]) => `${(k / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${b}`).join(" · ");
  return (
    <div role="tabpanel" aria-label="Denetimler" className="ayar-sekme-g">
      <p className="small muted">Yükleme ancak tutarsızlık bulan denetimlerin hiçbiri geçmezlik göstermezse yazılır: tablodaki satır sayısı = veritabanındaki kayıt = müvekkilden ulaşılan kayıt; tahsilat ve masraf toplamları yıl ve para birimine göre aynı; müvekkil numarası tek; var olmayan müvekkile bağlantı yok. “i” ile gösterilenler sayılır ve gösterilir, yazmayı kapatmaz.</p>
      <p role="status" className={basarisiz === 0 ? "small" : "small bad"}>{basarisiz === 0 ? "Bütün denetimler geçti." : `${basarisiz} denetim geçmedi; veritabanına yazılmaz.`}{bilgi.length > 0 ? ` ${bilgi.length} bilgi notu.` : ""}</p>
      <Tablo
        ad="rapor-denetim"
        etiket="Denetimler"
        satirlar={l}
        anahtar={(x) => x.ad}
        sutunlar={[
          { id: "denetim", baslik: "Denetim", hucre: (x) => x.ad },
          { id: "sonuc", baslik: "Sonuç", hucre: (x) => (x.gecti ? "✓ geçti" : x.tur === "bilgi" ? <span><span className="es-bilgi-i" aria-label="bilgi">i</span> {say(x.bulunan)}{onEslesmemis && x.ad.startsWith("Eşleşmemiş dosya") ? <> · <button type="button" className="btn ghost sm" onClick={onEslesmemis}>Eşleşmemiş sekmesi</button></> : null}</span> : "✗ geçmedi") },
          { id: "beklenen", baslik: "Beklenen", sag: true, hucre: (x) => say(x.beklenen) },
          { id: "bulunan", baslik: "Bulunan", sag: true, hucre: (x) => say(x.bulunan) },
          { id: "fark", baslik: "Fark", hucre: (x) => x.ayrinti ?? "" },
        ]}
      />
      <p className="small">Yalnız ay yazılı tahsilat satırı (tarih yok, dönem aydan alındı): {say(sonuc.rapor.sadeceAy.satir)}{sonuc.rapor.sadeceAy.satir > 0 ? ` · toplam ${lira(sonuc.rapor.sadeceAy.toplam)}` : ""}</p>
      <h4>Tarih ve ay uyuşmuyor: {say(sonuc.rapor.tarihAyUyusmuyor.length)}</h4>
      {sonuc.rapor.tarihAyUyusmuyor.length === 0 ? <p className="small muted">Yok.</p> : (
        <ul className="set-list" aria-label="Tarih ve ay uyuşmuyor">{sonuc.rapor.tarihAyUyusmuyor.slice(0, 50).map((r) => <li key={r.id} className="small">{r.id} · tarih {r.tarih} · ay “{r.ay}” (dönem tarihten)</li>)}</ul>
      )}
      <h4>Tarihi onarılan para satırı: {say(onarilan.satirlar.length)}{onarilan.satirlar.length > 0 ? ` · toplam ${lira(onarilan.toplam)}` : ""}</h4>
      <p className="small muted">Yazılan tarih yazım kuralıyla okunabilen satırlar (ör. “22/072025”): yılı değişmiş olabilir.</p>
      {onarilan.satirlar.length === 0 ? <p className="small muted">Yok.</p> : (
        <SayfaliListe etiket="Tarihi onarılan para satırları" ogeler={onarilan.satirlar} metin={(r) => `${r.id} ${r.eski} ${r.yeni}`} satirlar={(sayfa) => (
          <Tablo
            ad="rapor-onarilan"
            etiket="Tarihi onarılan para satırları"
            satirlar={sayfa}
            anahtar={(r) => `${r.koleksiyon}|${r.id}`}
            sutunlar={[
              { id: "kayit", baslik: "Kayıt", hucre: (r) => r.id },
              { id: "eski", baslik: "Yazılan tarih", hucre: (r) => r.eski },
              { id: "yeni", baslik: "Okunan tarih", hucre: (r) => r.yeni },
              { id: "tutar", baslik: "Tutar", sag: true, hucre: (r) => lira(r.tutar) },
            ]}
          />
        )} />
      )}
    </div>
  );
}

/** "Eşleşmemiş": the rows the rules could not tie with certainty, by kind and typed name, biggest total first. Read-only; a person ties them in Mali. */
export function EslesmemisSekmesi({ sonuc }: { sonuc: AktarimSonucu }) {
  const l = Object.entries(sonuc.rapor.eslesmemis);
  const lira = (t: Record<string, number>): string => Object.entries(t).map(([b, k]) => `${(k / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${b}`).join(" · ");
  return (
    <div role="tabpanel" aria-label="Eşleşmemiş" className="ayar-sekme-g">
      <p className="small muted">Gelir, masraf ve anlaşma satırları müvekkil numarası, tam ad, kendi dosyası ya da adı tek bir müvekkile uyduğunda bağlanır. Kalanlar yazıldığı adla durur; Mali sayfasındaki “Eşleşmemiş” sekmesinden bir müvekkile (isterseniz dosyasıyla) bağlanır ya da yeni müvekkil açılır. <a className="link" href="#mali?e=">Mali’de aç</a></p>
      {Object.entries(sonuc.rapor.otomatikBaglanan ?? {}).map(([tur, o]) => <p key={tur} className="small" aria-label={`Otomatik bağlanan ${ad(tur)}`}>Otomatik bağlanan: {ad(tur)} · {say(o.satir)} satır{lira(o.toplam) !== "" ? ` · ${lira(o.toplam)}` : ""} (numarayla bağlananlardan ayrı; adı tek bir müvekkile uydu)</p>)}
      {l.length === 0 ? <p className="small muted">Eşleşmemiş kayıt yok.</p> : l.map(([tur, t]) => (
        <section key={tur} aria-label={`Eşleşmemiş ${ad(tur)}`}>
          <h4>{ad(tur)} · {say(t.satir)} satır{lira(t.toplam) !== "" ? ` · ${lira(t.toplam)}` : ""}</h4>
          <SayfaliListe etiket={`Eşleşmemiş ${ad(tur)}`} ogeler={t.gruplar} metin={(g) => g.etiket} bos="Yok." satirlar={(sayfa) => (
            <Tablo
              ad={`rapor-eslesmemis-${tur}`}
              etiket={`Eşleşmemiş ${ad(tur)} grupları`}
              satirlar={sayfa}
              anahtar={(g) => g.etiket}
              sutunlar={[
                { id: "ad", baslik: "Yazılan ad", hucre: (g) => (g.etiket === "" ? "(adsız)" : g.etiket) },
                { id: "satir", baslik: "Satır", sag: true, hucre: (g) => say(g.satir) },
                { id: "toplam", baslik: "Toplam", hucre: (g) => lira(g.toplam) },
                { id: "yil", baslik: "Yıllar", hucre: (g) => g.yillar.join(", ") },
                { id: "oneri", baslik: "Öneri", hucre: (g) => <>{g.oneri ? `${g.oneri.muvekkil} · ${g.oneri.aciklama}` : ""}{g.notlar.map((n) => <div key={n} className="small muted">Tabloda yazan: {n}</div>)}</> },
              ]}
            />
          )} />
        </section>
      ))}
    </div>
  );
}

/** "Onay bekleyen eşleşmeler": names tied to a müvekkil by a weaker match, for a person to confirm. */
export function EslesmeSekmesi({ sonuc }: { sonuc: AktarimSonucu }) {
  const l = sonuc.rapor.kismiEslesmeler;
  return (
    <div role="tabpanel" aria-label="Onay bekleyen eşleşmeler" className="ayar-sekme-g">
      <p className="small muted">Yazılan ad, müvekkilin adının tam sözcük olarak bir parçasıyla bağlandı. Doğru olup olmadığına bir göz atın.</p>
      <SayfaliListe etiket="Ada göre bağlanan" ogeler={l} metin={(e) => `${e.ad} ${e.muvekkil} ${e.muvekkilAdi}`} bos="Ada göre bağlanan yok." satirlar={(sayfa) => (
        <Tablo
          ad="rapor-ada-gore"
          etiket="Ada göre bağlanan"
          satirlar={sayfa}
          anahtar={(e) => `${e.ad}|${e.muvekkil}`}
          sutunlar={[
            { id: "ad", baslik: "Yazılan ad", hucre: (e) => e.ad },
            { id: "muvekkil", baslik: "Bağlanan müvekkil", hucre: (e) => `${e.muvekkil} · ${e.muvekkilAdi}` },
            { id: "satir", baslik: "Satır", sag: true, hucre: (e) => e.sayi },
          ]}
        />
      )} />
    </div>
  );
}

/** "Kısa listeler": the three lists of §8.1, each a table whose rows lead to the dosya. */
export function KisaListelerSekmesi({ sonuc }: { sonuc: AktarimSonucu }) {
  const k = sonuc.kisaListeler;
  const listeler = [
    { baslik: "Süresi son 30 günde dolmuş, hâlâ açık süreler", satirlar: k.sureler },
    { baslik: "Günü son 14 günde geçmiş, hâlâ açık görevler", satirlar: k.gorevler },
    { baslik: "Son 14 günde yapılmış, sonucu girilmemiş duruşmalar", satirlar: k.durusmalar },
  ];
  return (
    <div role="tabpanel" aria-label="Kısa listeler" className="ayar-sekme-g">
      <p className="small muted">Geçmişe atılan işler arasında canlı bir yükümlülük kalmasın diye: bunlara bir göz atın.</p>
      {listeler.map((l) => (
        <div key={l.baslik}>
          <p className="small"><strong>{l.baslik}</strong> ({l.satirlar.length})</p>
          <SayfaliListe etiket={l.baslik} ogeler={l.satirlar} metin={(s) => `${s.id} ${gunMetni(s.gun)} ${s.ozet} ${s.dosya ?? ""} ${s.sorumlu ?? ""}`} bos="Yok." satirlar={(sayfa) => (
            <Tablo
              ad={`rapor-kisa-${l.baslik}`}
              etiket={l.baslik}
              satirlar={sayfa}
              anahtar={(s) => s.id}
              sutunlar={[
                { id: "kayit", baslik: "Kayıt", hucre: (s) => s.id },
                { id: "gun", baslik: "Gün", hucre: (s) => gunMetni(s.gun) },
                { id: "metin", baslik: "Metin", hucre: (s) => s.ozet },
                { id: "dosya", baslik: "Dosya", hucre: (s) => (s.dosya ? <a href={`#dosyalar?k=${encodeURIComponent(s.dosya)}`}>{s.dosya}</a> : "") },
                { id: "sorumlu", baslik: "Sorumlu", hucre: (s) => s.sorumlu ?? "" },
              ]}
            />
          )} />
        </div>
      ))}
    </div>
  );
}

/** "Diğer bulgular": who wrote without being on the team, broken links, repeated numbers and skipped rows. */
export function DigerSekmesi({ sonuc }: { sonuc: AktarimSonucu }) {
  const l = useMemo(() => satirlar(sonuc), [sonuc]);
  const yazanlar = sonuc.rapor.ekipDisiYazanlar;
  const liste = (baslik: string, satirlar: string[]) => (
    <div key={baslik}>
      <p className="small"><strong>{baslik}</strong> ({satirlar.length})</p>
      <SayfaliListe etiket={baslik} ogeler={satirlar} metin={(s) => s} bos="Yok." satirlar={(sayfa) => (
        <ul className="set-list" aria-label={baslik}>{sayfa.map((s, i) => <li key={i} className="small">{s}</li>)}</ul>
      )} />
    </div>
  );
  return (
    <div role="tabpanel" aria-label="Diğer bulgular" className="ayar-sekme-g">
      <div>
        <p className="small"><strong>Ekip dışı yazan (program, dönüşüm, eski kullanıcı)</strong> ({say(topla(yazanlar))})</p>
        <SayfaliListe etiket="Ekip dışı yazan" ogeler={yazanlar} metin={(y) => y.deger} bos="Yok." satirlar={(sayfa) => (
          <Tablo
            ad="rapor-ekip-disi"
            etiket="Ekip dışı yazan"
            sinif="ayar-dar"
            satirlar={sayfa}
            anahtar={(y) => y.deger}
            sutunlar={[
              { id: "yazan", baslik: "Yazan", hucre: (y) => y.deger },
              { id: "satir", baslik: "Satır", sag: true, hucre: (y) => say(y.sayi) },
            ]}
          />
        )} />
      </div>
      {liste("Kopuk bağlantılar", l.kopuk)}
      {liste("Yinelenen / çakışan numaralar", l.yinelenen)}
      {liste("Atlanan satırlar", l.atlanan)}
    </div>
  );
}
