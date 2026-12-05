import { useSayfaHafizasi } from "../../app/geri";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { buroDisinda } from "../../../alan/buro/sorgular";
import { BELGE_ALANLARI, belgeSecenekleri, belgeSirala, belgeSuz, BOS_BELGE_SUZGEC, type BelgeAlani, type BelgeGorunum, type BelgeSira } from "../../../alan/belge/sorguListe";
import { belgeGorunumu, taslakSatirlari } from "../../../oturum/belgeVeri";
import { Ikon } from "../../app/Ikon";
import { useBuro, useOturum } from "../../kancalar";
import { FiltreCipleri, FiltrePaneli, type FiltreGrubu } from "../ortak/FiltrePaneli";
import { ListeCubugu } from "../ortak/ListeCubugu";
import { BuroBos } from "../ortak/Buro";
import { belgeAcikAdresi, belgeAdresiOku, belgeAdresiYaz, type BelgeListeDurumu } from "./belgeAdres";
import { BelgeKayitPenceresi, BelgeSilPenceresi } from "./BelgeKayitFormlari";
import { BelgeOnizleme } from "./BelgeOnizleme";
import { BelgeTablosu } from "./BelgeSatirlari";
import { kayitsizMi, taslaklariDinle, taslaklarOku } from "./taslakDurum";

/** Saved rows drawn at first and per "Daha fazla göster". */
const SAYFA = 100;

const GORUNUMLER: { id: BelgeGorunum; ad: string }[] = [
  { id: "hepsi", ad: "Tümü" },
  { id: "taslaklarim", ad: "Taslaklarım" },
  { id: "kaydedilmedi", ad: "Kaydedilmemiş" },
  { id: "drive", ad: "Drive’da" },
  { id: "sunuldu", ad: "Sunuldu" },
  { id: "hafta", ad: "Bu hafta" },
];

const SIRALAR: { id: BelgeSira; ad: string }[] = [
  { id: "son", ad: "Son değişikliğe göre" },
  { id: "ad", ad: "Ada göre" },
];

const ALAN_AD: Record<BelgeAlani, string> = { tur: "Tür", dosya: "Dosya", muvekkil: "Müvekkil", yazan: "Yazan", kanal: "Kanal" };

/**
 * The Belgeler list: the saved documents of the office (BELGE KAYITLARI) and this session's unsaved drafts, which come
 * first. No document text is stored in a sheet. The state of the list (search, view, filters, sort) lives in the address.
 */
export function BelgeListesi({ bugun }: { bugun: string }) {
  const o = useOturum();
  const [d, setD] = useState<BelgeListeDurumu>(() => belgeAdresiOku(location.hash));
  const [onizlenen, setOnizlenen] = useState<string | null>(null);
  const [sunuldu, setSunuldu] = useState(false);
  const [silinecek, setSilinecek] = useState(false);
  const [kadar, setKadar] = useSayfaHafizasi("belgeler", { imza: "", adet: SAYFA });
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const { f, sira } = d;
  const kim = o.profil?.kisa ?? "";
  const bellek = useMemo(() => taslaklar.filter(kayitsizMi).map((t) => ({ id: t.id, ad: t.ad, dosyaNo: t.dosyaNo, tur: t.sablon })), [taslaklar]);
  const baglandi = o.magaza !== null && o.profil !== null;
  const g = useMemo(() => (o.magaza && o.profil ? belgeGorunumu(o.magaza, bellek, o.profil.kisa) : null), [o.magaza, o.profil, bellek]);
  // a paper belongs to its dosya's büro; one with no dosya shows under every choice
  const buro = useBuro();
  const hepsiBurolar = useMemo(() => g?.satirlar ?? taslakSatirlari(bellek, kim || "oturum"), [g, bellek, kim]);
  const tum = useMemo(() => hepsiBurolar.filter((s) => !buroDisinda(buro.disi.dosya, s.dosya)), [hepsiBurolar, buro.disi]);

  const gorunen = useMemo(() => belgeSirala(belgeSuz(tum, f, bugun, kim), sira), [tum, f, bugun, kim, sira]);
  const kayitsiz = gorunen.filter((s) => s.durum === "Kaydedilmedi");
  const kayitli = gorunen.filter((s) => s.durum !== "Kaydedilmedi");
  const imza = belgeAdresiYaz(d);
  const adet = kadar.imza === imza ? kadar.adet : SAYFA;
  const kalan = kayitli.length - Math.min(kayitli.length, adet);

  // the address follows the state without a history entry of its own: Back from a document lands on this same list
  useEffect(() => {
    if (location.hash !== imza && !belgeAcikAdresi(location.hash)) history.replaceState(history.state, "", imza);
  }, [imza]);
  useEffect(() => {
    const dinle = () => {
      if (!belgeAcikAdresi(location.hash)) setD(belgeAdresiOku(location.hash));
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);

  // a view chip is drawn only when choosing it would change the list (some, not all, of the rows); the chosen one always stays
  const hepsiSay = belgeSuz(tum, { ...f, gorunum: "hepsi" }, bugun, kim).length;
  const gorunumler = GORUNUMLER.flatMap((g) => {
    const n = g.id === "hepsi" ? hepsiSay : belgeSuz(tum, { ...f, gorunum: g.id }, bugun, kim).length;
    return g.id === "hepsi" || g.id === f.gorunum || (n > 0 && n < hepsiSay) ? [{ id: g.id, ad: `${g.ad} ${n}` }] : [];
  });
  const onizleme = onizlenen ? kayitli.find((s) => s.kayitNo === onizlenen) : undefined;

  const gruplar: FiltreGrubu[] = BELGE_ALANLARI.map((a) => ({ id: a, ad: ALAN_AD[a], secili: f[a], secenekler: belgeSecenekleri(tum, f, a, bugun, kim) }));
  const suzguc = (yeni: typeof f) => setD({ ...d, f: yeni });
  const bos = { tur: [], dosya: [], muvekkil: [], yazan: [], kanal: [] };
  const hicbiri = f.sorgu === "" && f.gorunum === "hepsi" && gruplar.every((x) => x.secili.length === 0);

  return (
    <>
      <ListeCubugu
        yerTutucu="Ara: ad, dosya, müvekkil  ( / )"
        aramaAdi="Belge ara"
        sorgu={f.sorgu}
        onSorgu={(sorgu) => suzguc({ ...f, sorgu })}
        filtre={(ek) => <FiltrePaneli gruplar={gruplar} onDegis={(id, secili) => suzguc({ ...f, [id]: secili })} onTemizle={() => suzguc({ ...f, ...bos })} ek={ek} />}
        sira={{ deger: sira, secenekler: SIRALAR, onDegis: (id) => setD({ ...d, sira: id as BelgeSira }) }}
        say={`${gorunen.length} belge`}
        gorunumler={gorunumler}
        gorunum={f.gorunum}
        onGorunum={(id) => suzguc({ ...f, gorunum: id as BelgeGorunum })}
      />
      <FiltreCipleri gruplar={gruplar} onDegis={(id, secili) => suzguc({ ...f, [id]: secili })} onTemizle={() => suzguc({ ...f, ...bos })} />
      <div className="dl2-liste">
        {gorunen.length === 0 ? (
          <div className="empty kartta">
            <div className="art neutral"><Ikon ad="file" /></div>
            {tum.length > 0 ? (
              <>
                <h3>Bu süzgeçlerle belge yok.</h3>
                <button type="button" className="btn" disabled={hicbiri} onClick={() => setD({ ...d, f: { ...BOS_BELGE_SUZGEC } })}>Süzgeçleri temizle</button>
              </>
            ) : hepsiBurolar.length > 0 ? (
              <BuroBos ne="belge" />
            ) : !baglandi ? (
              <>
                <h3>Kayıtlı belge yok</h3>
                <p role="status">Önce büro kayıtlarına bağlanın. Taslak bu ekranda kalır.</p>
              </>
            ) : g === null ? (
              <>
                <h3>Belge kayıtları okunmadı</h3>
                <p role="status">Belge kayıtları şu an gösterilemiyor; sayfayı yenileyip yeniden deneyin. Taslak bu ekranda kalır.</p>
              </>
            ) : (
              <>
                <h3>Henüz belge yok</h3>
                <p>Bir dosyadan ya da üstteki “+ Yeni” ile ilk taslağı açın. Drive’a kaydettiğiniz belgeler burada listelenir.</p>
              </>
            )}
          </div>
        ) : (
          <>
            {kayitsiz.length > 0 ? (
              <section aria-label="Kaydedilmemiş taslaklar">
                <h3 className="card-t bl-baslik">Kaydedilmemiş taslaklar<span className="count">{kayitsiz.length}</span></h3>
                <p className="small muted bl-uyari">Drive’a kaydedilmemiş çalışmalar. Dosyaya bağlı olanlar büro kayıtlarında da durur; ötekiler yalnız bu bilgisayarda.</p>
                <BelgeTablosu satirlar={kayitsiz} bugun={bugun} taslaklar={taslaklar} />
              </section>
            ) : null}
            {kayitli.length > 0 ? (
              <section aria-label="Kayıtlı belgeler">
                {kayitsiz.length > 0 ? <h3 className="card-t bl-baslik">Kayıtlı belgeler<span className="count">{kayitli.length}</span></h3> : null}
                <BelgeTablosu satirlar={kayitli.slice(0, adet)} bugun={bugun} taslaklar={taslaklar} onSec={(s) => setOnizlenen(s.kayitNo)} />
                {kalan > 0 ? (
                  <button type="button" className="btn dl2-daha" onClick={() => setKadar({ imza, adet: adet + SAYFA })}>Daha fazla göster ({Math.min(SAYFA, kalan)})</button>
                ) : null}
              </section>
            ) : null}
          </>
        )}
      </div>
      {onizleme ? <BelgeOnizleme satir={onizleme} onKapat={() => setOnizlenen(null)} onSunuldu={() => setSunuldu(true)} onSil={() => setSilinecek(true)} /> : null}
      {onizleme && sunuldu ? <BelgeKayitPenceresi eylem="sunuldu" satir={onizleme} bugun={bugun} onKapat={() => setSunuldu(false)} /> : null}
      {onizleme && silinecek ? <BelgeSilPenceresi satir={onizleme} onKapat={() => setSilinecek(false)} onSilindi={() => { setSilinecek(false); setOnizlenen(null); }} /> : null}
    </>
  );
}
