import { useEffect, useMemo, useState } from "react";
import { durumTonu } from "../../../alan/dosya/sorguListe";
import { muvekkilBul, pasifMi, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { liraMetni } from "../../../cekirdek/para";
import { bugun } from "../../../cekirdek/tarih";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { useYeni } from "../../app/yeniBaglam";
import { Rakam, Sekmeler, type SekmeTanimi } from "../../ds/ayarParcalari";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { BirlestirPenceresi } from "../ayarlar/BirlestirPenceresi";
import { AcilirMenu } from "../ortak/AcilirMenu";
import { DosyaBilgiler } from "./DosyaBilgiler";
import { klasorAdresi } from "./DriveListesi";
import { NedenFormu } from "./NedenFormu";
import { BilgilerSekmesi } from "./MuvekkilBilgiler";
import { MaliSekmesi } from "./MuvekkilMali";
import { BelgelerSekmesi, DosyalarSekmesi, IsSekmesi, TakvimSekmesi } from "./MuvekkilSekmeleri";
import { muvekkilOzeti } from "./MuvekkilVeri";

const YAZMA_KAPALI = "Önce tablolara bağlanın ve kim olduğunuzu seçin.";

type Sekme = "dosyalar" | "is" | "takvim" | "belgeler" | "mali" | "bilgiler";
const SEKME_ID: readonly Sekme[] = ["dosyalar", "is", "takvim", "belgeler", "mali", "bilgiler"];

/** The open tab as the address holds it (`#dosyalar?m=M-0042&s=is`); the first tab is the plain address. */
const sekmeOku = (hash: string): Sekme => {
  const s = new URLSearchParams(hash.split("?")[1] ?? "").get("s");
  return SEKME_ID.find((x) => x === s) ?? "dosyalar";
};
const adres = (no: string, s: Sekme): string => `#dosyalar?m=${encodeURIComponent(no)}${s === "dosyalar" ? "" : `&s=${s}`}`;

const TUR_ETIKETI: Record<string, string> = { "Gerçek kişi": "Kişi", "Tüzel kişi": "Şirket" };
const para = (k: number): string => `${liraMetni(k as never)} TL`;

/**
 * A client's page: everything about one müvekkil at once. The header (name, chips, Drive folder, "Yeni", "⋯"), a row of
 * numbers, and tabs for its dosyalar, work, calendar, documents, money and details. The address keeps the open tab.
 */
export function MuvekkilSayfa({ no, okuma, simdi }: { no: string; okuma: OfisIzgara | null; simdi: Date }) {
  const m = muvekkilBul(okuma, no);
  const o = useOturum();
  const komut = useKomut();
  const yeni = useYeni();
  const [sekme, setSekme] = useState<Sekme>(() => sekmeOku(location.hash));
  const [form, setForm] = useState(false);
  const yonetici = useYonetici();
  const [birlestir, setBirlestir] = useState(false);
  const gun = bugun(simdi);
  const kayit = m?.kayit ?? no;
  const zaman = zamanIso(simdi);
  const ozet = useMemo(() => muvekkilOzeti(okuma, kayit, gun, zaman), [okuma, kayit, gun, zaman]);
  const mali = useMemo(() => (o.magaza ? muvekkilMalisi(o.magaza, kayit, gun) : null), [o.magaza, kayit, gun]);
  const takim = o.magaza?.baglanti?.ekip;
  const ekip = useMemo(() => (takim ?? []).map((e) => ({ kisa: e.kisa, ad: e.ad })), [takim]);

  useEffect(() => {
    setSekme(sekmeOku(location.hash));
    const dinle = () => setSekme(sekmeOku(location.hash));
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, [no]);

  if (!m) {
    return (
      <div className="page">
        <div className="empty">
          <h3>Kayıt bulunamadı</h3>
          <p>Bu kayıt no okunan tablolarda yok.</p>
          <a className="btn" href="#dosyalar?sekme=M%C3%BCvekkiller">Müvekkillere dön</a>
        </div>
      </div>
    );
  }

  const yazabilir = o.magaza !== null && o.profil !== null;
  const pasif = pasifMi(m.durum ?? "");
  const sekmeler: SekmeTanimi[] = [
    { id: "dosyalar", ad: "Dosyalar", sayi: ozet.dosyalar.length },
    { id: "is", ad: "İş", sayi: ozet.gorevler.filter((g) => !/^(tamam|yapıld|iptal)/i.test(g.durum.trim().toLocaleLowerCase("tr"))).length },
    { id: "takvim", ad: "Takvim", sayi: ozet.takvim.length },
    { id: "belgeler", ad: "Belgeler" },
    ...(mali ? [{ id: "mali", ad: "Mali" }] : []),
    { id: "bilgiler", ad: "Bilgiler" },
  ];
  // a tab the address names but the page does not offer (Mali without the gelir file) falls back to the first
  const acik: Sekme = sekmeler.some((s) => s.id === sekme) ? sekme : "dosyalar";
  const sec = (id: string) => {
    const s = id as Sekme;
    setSekme(s);
    history.replaceState(null, "", adres(no, s));
  };
  const bekleyen = ozet.takvim.find((x) => x.bekliyor);
  const siradaki = ozet.takvim.find((x) => !x.bekliyor);
  const bilgiler = [
    {
      baslik: "İletişim",
      alanlar: [
        { etiket: "Telefon", deger: m.telefon ?? "", alan: "telefon", sinif: "num" },
        { etiket: "E-posta", deger: m.eposta ?? "", alan: "eposta" },
      ],
    },
    {
      baslik: "Kayıt",
      alanlar: [
        { etiket: "Sorumlu", deger: m.sorumlu ?? "", alan: "sorumlu" },
        { etiket: "Büro", deger: m.buro ?? "", alan: "buro" },
        { etiket: "Drive", deger: m.drive ?? "", baglanti: true },
      ],
    },
  ];
  // the Bilgiler tab says all of it, so the panel is not drawn beside it
  const panelVar = acik !== "bilgiler" && bilgiler.some((b) => b.alanlar.some((a) => a.deger.trim() !== ""));

  return (
    <div className="split dosya-split muv-page">
      {form ? (
        <NedenFormu
          baslik="Müvekkili pasif yap"
          dugme="Pasif yap"
          mesgul={komut.calisiyor}
          onGonder={async (neden) => {
            const y = await komut.calistir("muvekkilPasifYap", { m: kayit, neden });
            return y !== null && y.yanit.durum !== "reddedildi";
          }}
          onKapat={() => setForm(false)}
        />
      ) : null}
      {birlestir ? <BirlestirPenceresi ilk={kayit} onKapat={() => setBirlestir(false)} /> : null}
      <div className="pane grow dosya-main">
        <div className="dosya-in">
          <div className="dh-row">
            <div className="dh">
              <div className="dh-crumb small muted"><a href="#dosyalar?sekme=M%C3%BCvekkiller">Müvekkiller</a></div>
              <h2 className="dh-title serif">{m.ad}</h2>
              <div className="dh-chips">
                <span className="chip num">{kayit}</span>
                {m.tur ? <span className="chip">{TUR_ETIKETI[m.tur] ?? m.tur}</span> : null}
                {m.durum ? <span className={`dl2-pill dl2-t-${durumTonu(m.durum)}`}>{m.durum}</span> : null}
                {m.sorumlu ? <span className="chip">{m.sorumlu}</span> : null}
                {m.buro ? <span className="chip">{m.buro}</span> : null}
              </div>
              {bekleyen ? <p className="dy-siradaki dl2-s-bekliyor">{bekleyen.ne} · {bekleyen.zaman} · {bekleyen.dosya}</p> : null}
              {siradaki ? <p className={`dy-siradaki dl2-s-${siradaki.ton}`}>Sıradaki: {siradaki.zaman} {siradaki.ne} · {siradaki.dosya}</p> : null}
            </div>
            <div className="dh-tools">
              {m.drive ? <a className="btn" href={klasorAdresi(m.drive)} target="_blank" rel="noopener">Klasörü Drive’da aç</a> : null}
              <button type="button" className="btn primary" aria-label="Bu müvekkile yeni kayıt" disabled={!yazabilir} title={yazabilir ? "Bu müvekkil için yeni kayıt" : YAZMA_KAPALI} onClick={() => yeni.ac("", { muvekkil: kayit })}>Yeni</button>
              <AcilirMenu etiket="⋯" ad="Diğer işlemler" sinif="btn icon">
                {(kapat) => (
                  <>
                    {pasif ? (
                      <button type="button" role="menuitem" className="mi" disabled={!yazabilir || komut.calisiyor} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => { kapat(); void komut.calistir("muvekkilAktifYap", { m: kayit, neden: "" }); }}>Etkin yap</button>
                    ) : (
                      <button type="button" role="menuitem" className="mi" disabled={!yazabilir} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => { kapat(); setForm(true); }}>Pasif yap</button>
                    )}
                    {yonetici ? <button type="button" role="menuitem" className="mi" disabled={!yazabilir} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => { kapat(); setBirlestir(true); }}>Başka bir kayıtla birleştir…</button> : null}
                  </>
                )}
              </AcilirMenu>
            </div>
          </div>
          <div className="ayar-rakamlar muv-rakamlar" role="group" aria-label="Özet">
            <Rakam sayi={ozet.acikDosya} ad="Açık dosya" />
            <Rakam sayi={ozet.yaklasanDurusma} ad="Yaklaşan duruşma" />
            <Rakam sayi={ozet.acikGorev} ad="Açık görev" />
            <Rakam sayi={ozet.acikSure} ad="Açık süre" />
            {mali ? <Rakam sayi={para(mali.tahsilEdilen)} ad="Tahsil edilen" /> : null}
            {mali ? <Rakam sayi={para(mali.bekleyen)} ad="Bekleyen" /> : null}
          </div>
          <Sekmeler etiket="Müvekkil sekmeleri" sekmeler={sekmeler} secili={acik} onSec={sec} />
          <div className="tab-body" role="tabpanel">
            {acik === "dosyalar" ? <DosyalarSekmesi ozet={ozet} ekip={ekip} simdi={simdi} /> : null}
            {acik === "is" ? <IsSekmesi ozet={ozet} muvekkil={kayit} simdi={simdi} /> : null}
            {acik === "takvim" ? <TakvimSekmesi ozet={ozet} simdi={simdi} /> : null}
            {acik === "belgeler" ? <BelgelerSekmesi ozet={ozet} muvekkil={kayit} drive={m.drive ?? ""} simdi={simdi} /> : null}
            {acik === "mali" && mali ? <MaliSekmesi mali={mali} ad={m.ad ?? ""} /> : null}
            {acik === "bilgiler" ? <BilgilerSekmesi m={m} no={kayit} /> : null}
          </div>
        </div>
      </div>
      {panelVar ? (
        <aside className="dock insp panel dy-yan" aria-label="Müvekkil paneli">
          <div className="panel-h"><h3 className="insp-t">Bilgiler</h3></div>
          <DosyaBilgiler no={kayit} bolumler={bilgiler} />
        </aside>
      ) : null}
    </div>
  );
}
