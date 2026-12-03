import { useState } from "react";
import { IKON_ADLARI, Ikon } from "../app/Ikon";
import { AramaliSecim, Anahtar, AsamaHaplari, BasHarfler, Dugme, FormAlani, FormIzgara, IkiSatir, KisiAdi, Kutucuk, MenuAyirici, MenuBasligi, MenuSatiri, ParaAlani, Para, Pencere, PencereAlt, Rozet, SayfaBasligi, SayiRozeti, Sekmeler, TarihAlani, TarihHucresi, Tablo, TINT_AILELERI, ToastSaglayici, tintOf, useToast, type DugmeTuru } from "./index";

/**
 * The gallery of the shared parts (release 2.21): the FAKE build only, opened with `?galeri` (and `&pencere` for the real window).
 * `import.meta.env.MODE` is a build-time constant, so the published build holds neither the route nor this page. The journey
 * "2.21-DS: galeri" measures its edges (`kenarOlc` in araclar/yolculuk.mjs). It holds no office rows.
 */
const KISILER = [["m-0001", "Doruk Endüstri A.Ş."], ["m-0002", "İpek Ardal"], ["m-0003", "Mavi İz Tasarım Ltd."], ["m-0004", "Ekin Soylu"], ["m-0005", "Atlas Seramik Ltd."]] as const;
const DUGMELER: [DugmeTuru, string][] = [["dolu", "Kaydet"], ["acik", "Dosyaya kaydet"], ["cerceveli", "Yazdır"], ["yazi", "Geri al"], ["tehlike", "Kaydı kaldır"], ["tehlikeDolu", "Dosyayı kapat"], ["menu", "Sırala"]];
const ASAMALAR = [{ id: "dilekce", ad: "Dilekçeler" }, { id: "tahkikat", ad: "Tahkikat" }, { id: "bilirkisi", ad: "Bilirkişi" }, { id: "karar", ad: "Karar" }];
const SATIRLAR = [
  { id: "1", ad: "Doruk Endüstri A.Ş. / Kamil Öztürk", alt: "İstanbul 12. İş Mahkemesi · 2025/306 E.", tur: "Dava", asama: "Karar", sorumlu: "Av. Deniz Aydın", sonraki: "Sonuç bekliyor", grup: "dikkat" },
  { id: "2", ad: "Lodos Atölye A.Ş. / Sedef Yapı Ltd.", alt: "İstanbul 8. Asliye Ticaret · 2026/184 E.", tur: "Dava", asama: "Tahkikat", sorumlu: "Av. Deniz Aydın", sonraki: "Bugün 14:45", grup: "tum" },
  { id: "3", ad: "Mavi İz Tasarım Ltd. / Aras Ambalaj Ltd.", alt: "İzmir 4. İcra Dairesi · 2026/425 E.", tur: "İcra", asama: "Ödeme emri", sorumlu: "Av. Bora Yel", sonraki: "10.12.2026", grup: "tum" },
] as const;

function Icerik() {
  const [sekme, setSekme] = useState("tumu");
  const [acik, setAcik] = useState(true);
  const [tutar, setTutar] = useState("12.500,00");
  const [tarih, setTarih] = useState("");
  const [secim, setSecim] = useState("");
  const goster = useToast();
  return (
    <div className="page galeri-sayfa">
      <SayfaBasligi baslik="Dosyalar" ustSatir="7 açık dosya" eylemler={<Dugme tur="dolu" ikon="plus" onClick={() => undefined}>Yeni dosya</Dugme>} />
      <Sekmeler etiket="Dosya türleri" secili={sekme} onSec={setSekme} sekmeler={[{ id: "tumu", ad: "Tümü", sayi: 7 }, { id: "dava", ad: "Dava", sayi: 5 }, { id: "icra", ad: "İcra", sayi: 1 }, { id: "sorusturma", ad: "Soruşturma", sayi: 0 }, { id: "arb", ad: "Arabuluculuk", sayi: 1 }]} />

      <section className="galeri-kart card" aria-label="Düğmeler" data-galeri="dugmeler">
        <h2 className="galeri-t">Düğmeler</h2>
        <div className="btn-row">
          {DUGMELER.map(([t, ad]) => <Dugme key={t} tur={t} onClick={() => undefined}>{ad}</Dugme>)}
          <Dugme tur="simge" ikon="more" etiket="Diğer işlemler" onClick={() => undefined} />
          <Dugme tur="dolu" calisiyor onClick={() => undefined}>Kaydediliyor</Dugme>
          <Dugme tur="cerceveli" disabled onClick={() => undefined}>Pasif</Dugme>
          <Dugme tur="dolu" kucuk onClick={() => undefined}>Küçük</Dugme>
        </div>
        <div className="btn-row galeri-satir">
          {TINT_AILELERI.map((t) => <Rozet key={t} ton={t}>{t}</Rozet>)}
          <SayiRozeti n={3} /><SayiRozeti n={0} />
        </div>
        <div className="btn-row galeri-satir">
          {TINT_AILELERI.map((t) => <Kutucuk key={t} ikon="mahkeme" ton={t} />)}
          {KISILER.map(([id, ad]) => <BasHarfler key={id} ad={ad} ton={tintOf(id)} />)}
        </div>
        <div className="galeri-satir"><AsamaHaplari asamalar={ASAMALAR} simdiki="tahkikat" /></div>
      </section>

      <section className="galeri-kart card" aria-label="Form" data-galeri="form">
        <h2 className="galeri-t">Form</h2>
        <FormIzgara etiket="Örnek form">
          <FormAlani etiket="Müvekkil" htmlFor="g-muv"><AramaliSecim id="g-muv" etiket="Müvekkil" secenekler={KISILER.map(([id, ad]) => ({ id, ad }))} deger={secim} onDegis={setSecim} /></FormAlani>
          <FormAlani etiket="Ad" htmlFor="g-ad" yardim="Dosyanın kısa adı."><input id="g-ad" className="input" defaultValue="Lodos Atölye A.Ş." /></FormAlani>
          <FormAlani etiket="Tür" htmlFor="g-tur"><select id="g-tur" className="select" defaultValue="dava"><option value="dava">Dava</option><option value="icra">İcra</option></select></FormAlani>
          <FormAlani etiket="Tutar" htmlFor="g-tutar" yardim="Tabloda yazan değer."><ParaAlani id="g-tutar" deger={tutar} onDegis={setTutar} /></FormAlani>
          <FormAlani etiket="Tarih" htmlFor="g-tarih"><TarihAlani id="g-tarih" deger={tarih} onDegis={setTarih} simdi={new Date()} kisayol /></FormAlani>
          <FormAlani etiket="Not" htmlFor="g-not"><textarea id="g-not" className="textarea" rows={2} defaultValue="Bir not." /></FormAlani>
          <FormAlani><Anahtar etiket="Kullanıcılara bildir" acik={acik} onDegis={setAcik} /></FormAlani>
        </FormIzgara>
      </section>

      <section className="galeri-kart" aria-label="Tablo" data-galeri="tablo">
        <Tablo<(typeof SATIRLAR)[number]> ad="galeri" etiket="Dosyalar" satirlar={SATIRLAR} anahtar={(s) => s.id} gruplar={[{ id: "dikkat", baslik: "Dikkat bekleyen", sabit: true }, { id: "tum", baslik: "Tüm dosyalar · sıradaki işe göre" }]} grup={(s) => s.grup}
          sutunlar={[
            { id: "ad", baslik: "Dosya", satirBasi: true, hucre: (s) => <IkiSatir baslik={s.ad} alt={s.alt} ikon={s.tur === "İcra" ? "icra" : "mahkeme"} ton={s.tur === "İcra" ? "orange" : "blue"} /> },
            { id: "tur", baslik: "Tür", hucre: (s) => s.tur },
            { id: "asama", baslik: "Aşama", hucre: (s) => <Rozet ton={s.asama === "Tahkikat" ? "blue" : s.asama === "Karar" ? "purple" : "orange"}>{s.asama}</Rozet> },
            { id: "sonraki", baslik: "Sıradaki", hucre: (s) => <TarihHucresi metin={s.sonraki} alt="Duruşma" ton={s.grup === "dikkat" ? "warn" : undefined} /> },
            { id: "sorumlu", baslik: "Sorumlu", hucre: (s) => <KisiAdi ad={s.sorumlu} /> },
            { id: "tutar", baslik: "Tutar", sag: true, hucre: () => <Para metin="12.500,00 ₺" /> },
          ]} />
      </section>

      <section className="galeri-kart card" aria-label="Simgeler" data-galeri="ikonlar">
        <h3>Simgeler</h3>
        <div className="galeri-ikonlar">
          {IKON_ADLARI.map((ad) => (
            <figure key={ad} className="galeri-ikon"><span className="g16"><Ikon ad={ad} /></span><span className="g20"><Ikon ad={ad} /></span><figcaption>{ad}</figcaption></figure>
          ))}
        </div>
      </section>
      <section className="galeri-kart card" aria-label="Menü ve bildirim" data-galeri="menu">
        <h2 className="galeri-t">Menü ve bildirim</h2>
        <div className="galeri-menu pop open" role="menu">
          <MenuBasligi>Dosya</MenuBasligi>
          <MenuSatiri ad="Dosyayı düzenle" ikon="duzenle" />
          <MenuSatiri ad="Belge ekle" ikon="file" ton="teal" ipucu="⌘B" />
          <MenuSatiri ad="Sırala: Sıradaki iş" secili />
          <MenuAyirici />
          <MenuSatiri ad="Dosyayı kapat" ikon="arsiv" tehlike />
        </div>
        <div className="btn-row galeri-satir"><Dugme tur="acik" onClick={() => goster({ metin: "Tahsilat kaydedildi.", tur: "tamam", eylem: { ad: "Geri al", onClick: () => undefined } })}>Bildirim göster</Dugme></div>
      </section>
    </div>
  );
}

export default function GaleriVitrini() {
  const [pencere, setPencere] = useState(() => new URLSearchParams(location.search).has("pencere"));
  const [tutar, setTutar] = useState("1.250,00");
  const [tarih, setTarih] = useState("");
  return (
    <ToastSaglayici>
      <Icerik />
      {pencere ? (
        <Pencere baslik="Tahsilat ekle" altBaslik="Doruk Endüstri A.Ş." ikon="tahsilat" boyut="M" onKapat={() => setPencere(false)} alt={<PencereAlt onVazgec={() => setPencere(false)} eylem="Kaydet" form="g-pencere-form" />}>
          <form id="g-pencere-form" className="pencere-form" onSubmit={(e) => e.preventDefault()}>
            <FormIzgara etiket="Tahsilat">
              <FormAlani etiket="Tutar" htmlFor="gp-tutar" yardim="Kuruş dahil yazın."><ParaAlani id="gp-tutar" deger={tutar} onDegis={setTutar} /></FormAlani>
              <FormAlani etiket="Tarih" htmlFor="gp-tarih"><TarihAlani id="gp-tarih" deger={tarih} onDegis={setTarih} simdi={new Date()} kisayol /></FormAlani>
              <FormAlani etiket="Açıklama" htmlFor="gp-ac"><input id="gp-ac" className="input" defaultValue="Havale" /></FormAlani>
            </FormIzgara>
          </form>
        </Pencere>
      ) : null}
    </ToastSaglayici>
  );
}
