import { useSayfaHafizasi } from "../../app/geri";
import { useEffect, useMemo, useState } from "react";
import { buroIcinde } from "../../../alan/buro/sorgular";
import { listeDurumu, muvekkilinDosyalari, muvekkilListesi, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { BOS_SUZGEC, DIGER, satirlariHazirla, secenekSayimi, sirala, suz, type Sira } from "../../../alan/dosya/sorguListe";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { muvekkilBakiyeHaritasi } from "../../../oturum/maliVeri";
import { Ikon } from "../../app/Ikon";
import { useBuro, useOturum, useSorgu } from "../../kancalar";
import { ListeCubugu } from "../ortak/ListeCubugu";
import { BuroBos } from "../ortak/Buro";
import { MuvekkilTablosu } from "./MuvekkilTablosu";
import { SorumluMenusu } from "./SorumluMenusu";
import { enYakinSiradaki } from "./DosyaTablosu";
import { SayfaBasligi, Sekmeler } from "../../ds";
import { tuzelMi } from "../../../alan/dosya/sorguListe";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { useVekaletUyarilari } from "../bugun/VekaletUyarisi";
import { SuzgecCipleri, SuzgecPaneli, type Secenek } from "./DosyaSuzgec";
import { muvekkilAdresOku, muvekkilAdresYaz, type MuvekkilDurumu, type MuvekkilSira } from "./listeAdres";
import { YINELENEN } from "../../app/bosMetin";

/** Rows drawn at first and per "Daha fazla göster". */
const SAYFA = 100;

/** The sort choices name the order that is really applied. */
const SIRALAR: { id: MuvekkilSira; ad: string }[] = [
  { id: "ad", ad: "Ad (A–Z)" },
  { id: "sonraki", ad: "Sıradaki tarih" },
  { id: "kayit", ad: "Kayıt no" },
];
const SIRA_KURALI: Record<MuvekkilSira, Sira> = { ad: "muvekkil", sonraki: "sonraki", kayit: "kayit" };

const kayitAdresi = (hash: string): boolean => new URLSearchParams(hash.split("?")[1] ?? "").has("m");

/** The Müvekkiller place: every client, two lines each, in Turkish alphabetical order unless another order is chosen. */
export function MuvekkillerListesi({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const oturum = useOturum();
  const [d, setD] = useState<MuvekkilDurumu>(() => muvekkilAdresOku(location.hash));
  const { sira } = d;
  const buro = useBuro();
  const f = useMemo(() => (buro.coklu && d.f.burolar.length ? { ...d.f, burolar: [] } : d.f), [d.f, buro.coklu]);
  const [gosterilen, setGosterilen] = useSayfaHafizasi("muvekkiller", { imza: "", adet: SAYFA });
  const zaman = zamanIso(simdi);
  const bakiyeler = useSorgu(muvekkilBakiyeHaritasi);
  const takim = oturum.magaza?.baglanti?.ekip;
  const ekip = useMemo(() => (takim ?? []).map((e) => ({ kisa: e.kisa, ad: e.ad, eposta: e.eposta, gelir: e.gelir, aktif: e.aktif })), [takim]);
  const tumu = useMemo(() => muvekkilListesi(okuma, zaman, bakiyeler), [okuma, zaman, bakiyeler]);
  const ham = useMemo(() => satirlariHazirla(tumu.filter((r) => buroIcinde(r.buro, buro.durum)), ekip), [tumu, ekip, buro.durum]);
  // another order keeps the alphabetical one among equals
  const kayitlar0 = useMemo(() => {
    const abc = sirala(suz(ham, f, zaman, ""), "muvekkil", zaman);
    return sira === "ad" ? abc : sirala(abc, SIRA_KURALI[sira], zaman);
  }, [ham, f, zaman, sira]);
  const secenekler = useMemo(() => {
    const adlar = new Map(ekip.map((e) => [e.kisa, e.ad]));
    const say = (grup: Parameters<typeof secenekSayimi>[2]): Secenek[] => secenekSayimi(ham, f, grup, zaman, "");
    return {
      durum: say("durum"),
      asama: [],
      sonraki: [],
      sorumlu: say("sorumlu")
        .map((x) => {
          const ad = adlar.get(x.deger);
          return ad && ad !== x.deger ? { ...x, etiket: `${ad} (${x.deger})` } : x;
        })
        // a name nobody on the team owns is data to clean, not a person to filter by
        .filter((x) => x.deger !== DIGER),
      mahkeme: [],
      tur: [],
      buro: say("buro"),
    };
  }, [ham, f, zaman, ekip]);
  // each client's next thing, from their files (kind under the date: Duruşma, Süre, Toplantı …)
  const siradakiler = useMemo(() => new Map(ham.map((r) => [r.kayit ?? "", enYakinSiradaki(muvekkilinDosyalari(okuma, r.kayit ?? ""), zaman)] as const)), [ham, okuma, zaman]);
  const [tur, setTur] = useState<"tumu" | "sirket" | "kisi" | "vekalet">("tumu");
  const vekaletNolari = useVekaletUyarilari(bugunIso(simdi)).map((u) => u.muvekkil.trim().toUpperCase());
  const turde = (r: Record<string, string>): boolean => tur === "tumu" || (tur === "vekalet" ? vekaletNolari.includes((r.kayit ?? "").trim().toUpperCase()) : tur === "sirket" ? tuzelMi(r.tur) : !tuzelMi(r.tur));
  const sayiTur = (t: typeof tur): number => kayitlar0.filter((r) => (t === "tumu" ? true : t === "vekalet" ? vekaletNolari.includes((r.kayit ?? "").trim().toUpperCase()) : t === "sirket" ? tuzelMi(r.tur) : !tuzelMi(r.tur))).length;
  const acikDosya = kayitlar0.reduce((n, r) => n + (Number(r.suren) || 0), 0);
  const sorumluAdlari = new Map(ekip.map((e) => [e.kisa, e.ad]));
  const durum = listeDurumu("muvekkil", okuma?.muvekkiller);
  const kayitlar = kayitlar0.filter(turde);
  const imza = muvekkilAdresYaz(d);
  const adet = gosterilen.imza === imza ? gosterilen.adet : SAYFA;
  const gorunen = useMemo(() => kayitlar.slice(0, adet), [kayitlar, adet]);
  const kalan = kayitlar.length - gorunen.length;

  // the address follows the state without a history entry of its own: Back from a client lands on this same list
  useEffect(() => {
    if (location.hash !== imza && !kayitAdresi(location.hash)) history.replaceState(history.state, "", imza);
  }, [imza]);
  useEffect(() => {
    const dinle = () => {
      if (!kayitAdresi(location.hash) && location.hash.startsWith("#muvekkiller")) setD(muvekkilAdresOku(location.hash));
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);

  const suzguc = (yeni: typeof f) => setD({ ...d, f: yeni });
  const hicbiri = f.sorgu === "" && f.durumlar.length + f.sorumlular.length + f.burolar.length === 0;

  return (
    <div className="page dl2 muv-liste">
      <SayfaBasligi baslik="Müvekkiller" ustSatir={`${kayitlar0.length.toLocaleString("tr-TR")} müvekkil · ${acikDosya.toLocaleString("tr-TR")} açık dosya`} />
      <Sekmeler etiket="Müvekkil türleri" secili={tur} onSec={(id) => setTur(id as typeof tur)} sekmeler={[{ id: "tumu", ad: "Tümü", sayi: sayiTur("tumu") }, { id: "sirket", ad: "Şirket", sayi: sayiTur("sirket") }, { id: "kisi", ad: "Kişi", sayi: sayiTur("kisi") }, { id: "vekalet", ad: "Vekâleti yaklaşan", sayi: sayiTur("vekalet") }]} />
      <ListeCubugu
        yerTutucu="Ara: müvekkil, kayıt no, telefon  ( / )"
        aramaAdi="Hızlı filtre"
        sorgu={f.sorgu}
        onSorgu={(sorgu) => suzguc({ ...f, sorgu })}
        filtre={(ek) => <SuzgecPaneli f={f} onF={suzguc} secenekler={secenekler} ek={ek} />}
        sira={{ deger: sira, secenekler: SIRALAR, onDegis: (id) => setD({ ...d, sira: id as MuvekkilSira }) }}
        yaninda={<SorumluMenusu secili={f.sorumlular} secenekler={secenekler.sorumlu} onSec={(k) => suzguc({ ...f, sorumlular: k })} />}
        say={`${kayitlar.length} müvekkil`}
        gorunumler={[]}
        gorunum="hepsi"
        onGorunum={() => undefined}
      />
      <SuzgecCipleri f={f} onF={suzguc} />
      <div className="dl2-liste">
        {kayitlar.length === 0 ? (
          <div className="empty kartta">
            <div className="art neutral"><Ikon ad="users" /></div>
            {ham.length > 0 ? (
              <>
                <h3>Bu süzgeçlerle müvekkil yok.</h3>
                <button type="button" className="btn" disabled={hicbiri} onClick={() => setD({ ...d, f: BOS_SUZGEC })}>Süzgeçleri temizle</button>
              </>
            ) : buro.secili && tumu.length > 0 ? (
              <BuroBos ne="müvekkil" />
            ) : durum.durum === "salt_okunur" ? (
              <h3>{YINELENEN}</h3>
            ) : durum.durum === "okundu" ? (
              <h3>Bu sekmede müvekkil yok.</h3>
            ) : (
              <>
                <h3>Önce büro kayıtlarına bağlanın</h3>
                <p>Kayıtlar her açılışta büro kayıtlarından okunur. Bu cihazda kopyası tutulmaz.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <MuvekkilTablosu {...(tur === "vekalet" ? { sekme: "vekaletname" } : {})} kayitlar={gorunen} siradaki={(r) => siradakiler.get(r.kayit ?? "") ?? null} sorumluAd={(k) => sorumluAdlari.get(k) ?? k} />
            {kalan > 0 ? (
              <button type="button" className="btn dl2-daha" onClick={() => setGosterilen({ imza, adet: adet + SAYFA })}>Daha fazla göster ({Math.min(SAYFA, kalan)})</button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
