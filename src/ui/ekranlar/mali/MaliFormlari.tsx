import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { bol, kurusOku, liraMetni, type Kurus } from "../../../cekirdek/para";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { masrafOdeyenleri } from "../../../oturum/komutlar";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { Bekle, AlanHatasi, alanHataOzellikleri, Anahtar, ParaAlani, Pencere, TarihAlani } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { FormAlt, type YeniBitti, type YeniFormOz, formSonucu } from "../ortak/FormAlt";
import { reddedildi } from "../../../oturum/kayitSonucu";
import { MakbuzOku } from "./MakbuzOku";
import { makbuzuSakla, makbuzYeri } from "../../../servis/makbuzSakla";
import { baslangicSecimi, secimEksik, SECIM_ISTEGI } from "../ortak/baglamSecimi";
import { AramaliAlan } from "../ortak/AramaliAlan";

export interface Secenek {
  kayit: string;
  ad: string;
}

/** `2026-11-30` + 1 month = `2026-12-30`; a short month keeps its last day. */
export function ayEkle(iso: string, n: number): string {
  const [y = 0, a = 1, g = 1] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, a - 1 + n, 1));
  const son = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(g, son)).padStart(2, "0")}`;
}

/** A form without its window: its fields, the words of a refusal, and the buttons. `onGonder` answers null when nothing was saved. */
function FormKabi({ baslik, onGonder, onBasari, children, mesgul, dugme, devre, ipucu, onKapat }: { baslik: string; onGonder: () => Promise<YeniBitti | null>; onBasari: (b: YeniBitti) => void; children: ReactNode; mesgul: boolean; dugme: string; devre?: boolean; ipucu?: string; onKapat: () => void; ardisik?: boolean | undefined; onArdisik?: ((v: boolean) => void) | undefined }) {
  async function gonder(e: FormEvent) {
    e.preventDefault();
    const b = await onGonder();
    if (b) onBasari(b);
  }
  return (
    <form aria-label={baslik} onSubmit={(e) => void gonder(e)}>
      {children}
      <FormAlt dugme={dugme} mesgul={mesgul} {...(devre !== undefined ? { devre } : {})} {...(ipucu ? { ipucu } : {})} onKapat={onKapat} />
    </form>
  );
}

/** The client drop-down of a money form: it starts on the open client (or empty) and never on the first of the list. */
function MuvekkilSecimi({ id, muvekkiller, deger, onDegis }: { id: string; muvekkiller: Secenek[]; deger: string; onDegis: (v: string) => void }) {
  const secenekler = useMemo(() => muvekkiller.map((x) => ({ id: x.kayit, ad: gorunenTaraf(x.ad), kod: x.kayit })), [muvekkiller]);
  return <AramaliAlan id={id} etiket="Müvekkil" bos="Müvekkil seçin" secenekler={secenekler} deger={deger} onDegis={onDegis} />;
}

/** The typed amount as kuruş, or the words that say why not. */
function tutarOku(metin: string): { kurus: Kurus } | { hata: string } {
  if (!metin.trim()) return { hata: "Tutarı yazın" };
  const k = kurusOku(metin.trim());
  return k.ok ? { kurus: k.deger } : { hata: hataMetni(k.kod) };
}

export interface TahsilatOn {
  muvekkil?: string;
  anlasma?: string;
  taksit?: string;
  dosya?: string;
  tutar?: string;
  tarih?: string;
}

const YONTEM = [["", "Belirtilmedi"], ["havale", "Havale / EFT"], ["nakit", "Nakit"], ["kart", "Kredi kartı"], ["cek", "Çek / senet"]] as const;

/** "Tahsilat ekle", and "Ödendi" of one instalment (the same sheet, pre-filled): the lawyer picks the date and the way. */
export function TahsilatFormu({ muvekkiller, bugun, on, onKapat }: { muvekkiller: Secenek[]; bugun: string; on?: TahsilatOn; onKapat: () => void }) {
  const [m, setM] = useState(baslangicSecimi(on?.muvekkil));
  return (
    <Pencere baslik="Tahsilat ekle" onKapat={onKapat} disKapatir={false}>
      <TahsilatFormuGovde
        muvekkil={m}
        eksikNeden={SECIM_ISTEGI.muvekkil}
        bugun={bugun}
        {...(on ? { on } : {})}
        ust={
          <>
            {on?.anlasma ? <p className="small muted">Anlaşma {on.anlasma} · taksit {on.taksit}</p> : null}
            <MuvekkilSecimi id="th-m" muvekkiller={muvekkiller} deger={m} onDegis={setM} />
          </>
        }
        onBitti={onKapat}
        onKapat={onKapat}
      />
    </Pencere>
  );
}

/** The fields of "Tahsilat ekle" for one müvekkil (and one dosya, when the payment is for it): amount, day, way, note. */
export function TahsilatFormuGovde({ muvekkil, dosya, bugun, on, ust, onBitti, onKapat, eksikNeden = "Önce müvekkili veya dosyayı seçin." }: { muvekkil: string; dosya?: string; bugun: string; on?: TahsilatOn; /** The sentence shown while no client is chosen. */ eksikNeden?: string } & YeniFormOz) {
  const komut = useKomut();
  const [tarih, setTarih] = useState(on?.tarih || bugun);
  const [tutar, setTutar] = useState(on?.tutar ?? "");
  const [yontem, setYontem] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [makbuz, setMakbuz] = useState("");
  const [taksit, setTaksit] = useState("");
  const [hata, setHata] = useState("");
  const o = useOturum();
  // the instalments this client still owes: one can be chosen, so the payment closes it
  const bekleyen = useMemo(() => {
    if (on?.anlasma || !muvekkil || !o.magaza) return [];
    return (muvekkilMalisi(o.magaza, muvekkil, bugun)?.anlasmalar ?? []).flatMap((a) => a.taksitler.filter((x) => x.durum !== "Ödendi").map((x) => ({ anahtar: `${a.kayitNo}|${x.no}`, anlasma: a.kayitNo, no: x.no, vade: x.vade, tutar: x.tutar })));
  }, [on?.anlasma, muvekkil, o.magaza, bugun]);
  const secilenTaksit = bekleyen.find((x) => x.anahtar === taksit);
  // less than the chosen instalment (publish 1.31): does the rest stay owed, or was it withheld as tax (stopaj, 20 %)?
  const [kalanSecim, setKalanSecim] = useState<boolean | null>(null);
  const odenen = kurusOku(tutar);
  const eksik = secilenTaksit && odenen.ok && odenen.deger > 0 && odenen.deger < secilenTaksit.tutar ? secilenTaksit.tutar - odenen.deger : 0;
  const stopajGibi = eksik > 0 && Math.abs(eksik - Math.round((secilenTaksit?.tutar ?? 0) * 0.2)) <= 1;
  const kalanBorc = eksik > 0 && (kalanSecim ?? !stopajGibi);
  function taksitSec(anahtar: string) {
    setTaksit(anahtar);
    const x = bekleyen.find((y) => y.anahtar === anahtar);
    if (x) setTutar(liraMetni(x.tutar));
  }
  async function gonder(): Promise<YeniBitti | null> {
    if (secimEksik("muvekkil", muvekkil)) return null;
    const t = tutarOku(tutar);
    if ("hata" in t) {
      setHata(t.hata);
      return null;
    }
    const dosyaNo = on?.dosya ?? dosya;
    const y = await komut.calistir("tahsilatKaydet", { muvekkil, tarih, net: t.kurus, ...(yontem ? { yontem } : {}), ...(aciklama.trim() ? { aciklama: aciklama.trim() } : {}), ...(dosyaNo ? { dosya: dosyaNo } : {}), ...(makbuz.trim() ? { makbuz: makbuz.trim() } : {}), ...(on?.anlasma ? { anlasma: on.anlasma } : {}), ...(on?.taksit ? { taksit: on.taksit } : {}), ...(secilenTaksit ? { anlasma: secilenTaksit.anlasma, taksit: secilenTaksit.no } : {}), ...(kalanBorc ? { kismi: "kalan" } : {}) });
    setHata("");
    if (!y || reddedildi(y)) return null;
    return formSonucu(y);
  }
  return (
    <FormKabi baslik="Tahsilat ekle" onGonder={gonder} onBasari={onBitti} mesgul={komut.calisiyor} dugme="Tahsilatı kaydet" devre={!muvekkil} ipucu={eksikNeden} onKapat={onKapat}>
      {ust}
      {bekleyen.length > 0 ? (
        <>
          <label className="small" htmlFor="th-taksit">Hangi taksiti ödüyor?</label>
          <select id="th-taksit" className="select" value={taksit} onChange={(e) => taksitSec(e.target.value)}>
            <option value="">Taksite bağlama</option>
            {bekleyen.map((x) => <option key={x.anahtar} value={x.anahtar}>{x.anlasma} · {x.no}. taksit · {x.vade ? x.vade.split("-").reverse().join(".") : "vadesiz"} · {liraMetni(x.tutar)} TL</option>)}
          </select>
        </>
      ) : null}
      {eksik > 0 ? (
        <fieldset>
          <legend className="small">Taksitten {liraMetni(eksik as Kurus)} TL eksik</legend>
          <label className="small"><input type="radio" name="th-eksik" checked={kalanBorc} onChange={() => setKalanSecim(true)} /> Kalan borç olarak kalsın (taksit bölünür)</label>
          <label className="small"><input type="radio" name="th-eksik" checked={!kalanBorc} onChange={() => setKalanSecim(false)} /> Stopaj kesintisi: taksit kapansın{stopajGibi ? " (eksik tutar %20’ye eşit)" : ""}</label>
          <p className="small muted">Her tahsilat için serbest meslek makbuzu düzenlenir (VUK m.236).</p>
        </fieldset>
      ) : null}
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="th-tarih">Tarih</label>
          <TarihAlani id="th-tarih" deger={tarih} onDegis={setTarih} />
        </div>
        <div>
          <label className="small" htmlFor="th-tutar">Tutar (TL)</label>
          <ParaAlani id="th-tutar" deger={tutar} onDegis={(v) => { setTutar(v); setHata(""); }} {...alanHataOzellikleri("th-tutar", hata)} />
          <AlanHatasi id="th-tutar" hata={hata} />
        </div>
      </div>
      <label className="small" htmlFor="th-yontem">Ödeme şekli</label>
      <select id="th-yontem" className="select" value={yontem} onChange={(e) => setYontem(e.target.value)}>
        {YONTEM.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
      </select>
      <label className="small" htmlFor="th-makbuz">Makbuz (isteğe bağlı)</label>
      <input id="th-makbuz" className="input" placeholder="Makbuz numarası veya bağlantısı" value={makbuz} onChange={(e) => setMakbuz(e.target.value)} />
      <label className="small" htmlFor="th-aciklama">Açıklama</label>
      <input id="th-aciklama" className="input" value={aciklama} onChange={(e) => setAciklama(e.target.value)} />
    </FormKabi>
  );
}

const ANLASMA_TURU = [["dosya", "Dosya ücreti"], ["aylik", "Aylık danışmanlık"], ["basari", "Başarı / karşı vekâlet"], ["diger", "Arabuluculuk / diğer"]] as const;

/** "Anlaşma ekle" as a window of its own (kept for the places that draw it alone). */
export function AnlasmaFormu({ muvekkiller, bugun, on, onKapat }: { muvekkiller: Secenek[]; bugun: string; on?: { muvekkil?: string }; onKapat: () => void }) {
  const [m, setM] = useState(baslangicSecimi(on?.muvekkil));
  return (
    <Pencere baslik="Anlaşma ekle" onKapat={onKapat} disKapatir={false}>
      <AnlasmaFormuGovde muvekkil={m} eksikNeden={SECIM_ISTEGI.muvekkil} bugun={bugun} ust={<MuvekkilSecimi id="ah-m" muvekkiller={muvekkiller} deger={m} onDegis={setM} />} onBitti={onKapat} onKapat={onKapat} />
    </Pencere>
  );
}

/** The fields of "Anlaşma ekle" for one müvekkil: the total, the kind, and an even split into monthly instalments (the first one takes the extra kuruş). */
export function AnlasmaFormuGovde({ muvekkil, bugun, ust, onBitti, onKapat, eksikNeden = "Önce müvekkili veya dosyayı seçin." }: { muvekkil: string; bugun: string; /** The sentence shown while no client is chosen. */ eksikNeden?: string } & YeniFormOz) {
  const komut = useKomut();
  const [tutar, setTutar] = useState("");
  const [tur, setTur] = useState<string>("dosya");
  const [adet, setAdet] = useState("1");
  const [ilk, setIlk] = useState(ayEkle(bugun, 1));
  const [hata, setHata] = useState("");
  const [adetHata, setAdetHata] = useState("");
  async function gonder(): Promise<YeniBitti | null> {
    if (secimEksik("muvekkil", muvekkil)) return null;
    setAdetHata("");
    const t = tutarOku(tutar);
    if ("hata" in t) {
      setHata(t.hata);
      return null;
    }
    const n = Number(adet);
    if (!Number.isInteger(n) || n < 1 || n > 120) {
      setAdetHata("Taksit sayısı 1 ile 120 arasında olmalı.");
      return null;
    }
    const paylar = bol(t.kurus, n);
    const taksitler = paylar.map((tutarPay, i) => ({ vade: ayEkle(ilk, i), tutar: tutarPay }));
    const y = await komut.calistir("anlasmaKaydet", { muvekkil, tutar: t.kurus, tur, taksitler });
    setHata("");
    if (!y || reddedildi(y)) return null;
    return formSonucu(y);
  }
  return (
    <FormKabi baslik="Anlaşma ekle" onGonder={gonder} onBasari={onBitti} mesgul={komut.calisiyor} dugme="Anlaşmayı kaydet" devre={muvekkil === ""} ipucu={eksikNeden} onKapat={onKapat}>
      {ust}
      <label className="small" htmlFor="ah-tur">Tür</label>
      <select id="ah-tur" className="select" value={tur} onChange={(e) => setTur(e.target.value)}>
        {ANLASMA_TURU.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
      </select>
      <label className="small" htmlFor="ah-tutar">Toplam tutar (TL)</label>
      <ParaAlani id="ah-tutar" deger={tutar} onDegis={(v) => { setTutar(v); setHata(""); }} {...alanHataOzellikleri("ah-tutar", hata)} />
          <AlanHatasi id="ah-tutar" hata={hata} />
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="ah-adet">Taksit sayısı</label>
          <input id="ah-adet" className="input" inputMode="numeric" value={adet} onChange={(e) => { setAdet(e.target.value); setAdetHata(""); }} {...alanHataOzellikleri("ah-adet", adetHata)} />
          <AlanHatasi id="ah-adet" hata={adetHata} />
        </div>
        <div>
          <label className="small" htmlFor="ah-ilk">İlk vade</label>
          <TarihAlani id="ah-ilk" deger={ilk} onDegis={setIlk} />
        </div>
      </div>
    </FormKabi>
  );
}

/** "Masraf ekle": an expense or an advance of one client. */
export function MasrafFormu({ muvekkiller, bugun, on, onKapat }: { muvekkiller: Secenek[]; bugun: string; on?: { muvekkil?: string }; onKapat: () => void }) {
  const [m, setM] = useState(baslangicSecimi(on?.muvekkil));
  return (
    <Pencere baslik="Masraf ekle" onKapat={onKapat} disKapatir={false}>
      <MasrafFormuGovde muvekkil={m} eksikNeden={SECIM_ISTEGI.muvekkil} bugun={bugun} ust={<MuvekkilSecimi id="mh-m" muvekkiller={muvekkiller} deger={m} onDegis={setM} />} onBitti={onKapat} onKapat={onKapat} />
    </Pencere>
  );
}

/** The fields of "Masraf ekle" for one müvekkil (and one dosya, when the expense is for it): nevi, day, amount, note. */
export function MasrafFormuGovde({ muvekkil, dosya, bugun, ust, ilk, onBitti, onKapat, eksikNeden = "Önce müvekkili veya dosyayı seçin." }: { muvekkil: string; dosya?: string; bugun: string; /** The sentence shown while no client is chosen. */ eksikNeden?: string; /** What the new expense starts with (said to the Asistan). */ ilk?: { tarih?: string; tutar?: string; aciklama?: string } } & YeniFormOz) {
  const komut = useKomut();
  const [tarih, setTarih] = useState(ilk?.tarih ?? bugun);
  const [nevi, setNevi] = useState("Masraf");
  const [tutar, setTutar] = useState(ilk?.tutar ?? "");
  const [aciklama, setAciklama] = useState(ilk?.aciklama ?? "");
  const [odeyen, setOdeyen] = useState("");
  const [yansit, setYansit] = useState(true);
  const [belge, setBelge] = useState("");
  const [hata, setHata] = useState("");
  const o = useOturum();
  const odeyenler = o.magaza?.baglanti ? masrafOdeyenleri(o.magaza.baglanti) : [];
  const [makbuzDosyasi, setMakbuzDosyasi] = useState<File | null>(null);
  const [sakla, setSakla] = useState(true);
  const [yukluyor, setYukluyor] = useState(false);
  const [makbuzHata, setMakbuzHata] = useState("");
  // a file already in Drive is not put there a second time when the expense is sent again
  const yuklenen = useRef<{ dosya: File; yer: string; adres: string } | null>(null);
  const yer = o.magaza && muvekkil ? makbuzYeri(o.magaza, muvekkil, dosya) : "";
  /** The address the expense keeps: "" when nothing is to be kept, null when the save to Drive failed. */
  async function makbuzuHazirla(): Promise<string | null> {
    if (!makbuzDosyasi || !sakla || !yer) return "";
    const once = yuklenen.current;
    if (once && once.dosya === makbuzDosyasi && once.yer === yer) return once.adres;
    setYukluyor(true);
    try {
      const y = await makbuzuSakla({ oturum: o.islem, ust: yer, gun: tarih || bugun, dosyaAdi: makbuzDosyasi.name, bayt: new Uint8Array(await makbuzDosyasi.arrayBuffer()) });
      if (!y.ok) {
        setMakbuzHata(`Masraf kaydedilmedi: makbuz Drive’a konamadı. ${hataMetni(y.kod, y.p ?? {})} “Makbuzu Drive klasörüne kaydet” işaretini kaldırırsanız masraf makbuzsuz kaydedilir.`);
        return null;
      }
      yuklenen.current = { dosya: makbuzDosyasi, yer, adres: y.deger.adres };
      return y.deger.adres;
    } finally {
      setYukluyor(false);
    }
  }
  async function gonder(): Promise<YeniBitti | null> {
    if (secimEksik("muvekkil", muvekkil)) return null;
    const t = tutarOku(tutar);
    if ("hata" in t) {
      setHata(t.hata);
      return null;
    }
    setMakbuzHata("");
    const makbuz = await makbuzuHazirla();
    if (makbuz === null) return null;
    const masrafMi = nevi === "Masraf";
    const y = await komut.calistir("masrafEkle", { muvekkil, tarih, nevi, tutar: t.kurus, ...(makbuz ? { makbuz } : {}), ...(aciklama.trim() ? { aciklama: aciklama.trim() } : {}), ...(dosya ? { dosya } : {}), ...(odeyen ? { odeyen } : {}), ...(masrafMi ? { tahsil: yansit ? "Müvekkil" : "Büro üstlenir" } : {}), ...(belge ? { belgeDurumu: belge } : {}) });
    setHata("");
    if (!y || reddedildi(y)) return null;
    return formSonucu(y);
  }
  return (
    <FormKabi baslik="Masraf ekle" onGonder={gonder} onBasari={onBitti} mesgul={komut.calisiyor} dugme="Masrafı kaydet" devre={!muvekkil || yukluyor} ipucu={eksikNeden} onKapat={onKapat}>
      {ust}
      <MakbuzOku bugun={bugun} onTarih={setTarih} onTutar={(t) => { setTutar(t); setBelge("Var"); }} onDosya={(f) => { setMakbuzDosyasi(f); setMakbuzHata(""); if (f) setBelge("Var"); }} sakla={sakla} onSakla={(v) => { setSakla(v); setMakbuzHata(""); }} yerVar={yer !== ""} />
      <Bekle mesgul={yukluyor} sinif="small" metin="Makbuz Drive’a konuyor…" />
      {makbuzHata ? <p className="small bad" role="alert">{makbuzHata}</p> : null}
      <label className="small" htmlFor="mh-nevi">Nevi</label>
      <select id="mh-nevi" className="select" value={nevi} onChange={(e) => setNevi(e.target.value)}>
        <option value="Masraf">Masraf</option>
        <option value="Avans">Avans</option>
      </select>
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="mh-tarih">Tarih</label>
          <TarihAlani id="mh-tarih" deger={tarih} onDegis={setTarih} />
        </div>
        <div>
          <label className="small" htmlFor="mh-tutar">Tutar (TL)</label>
          <ParaAlani id="mh-tutar" deger={tutar} onDegis={(v) => { setTutar(v); setHata(""); }} {...alanHataOzellikleri("mh-tutar", hata)} />
          <AlanHatasi id="mh-tutar" hata={hata} />
        </div>
      </div>
      {odeyenler.length > 0 ? (
        <>
          <label className="small" htmlFor="mh-odeyen">Kim ödedi?</label>
          <select id="mh-odeyen" className="select" value={odeyen} onChange={(e) => setOdeyen(e.target.value)}>
            <option value="">Belirtilmedi</option>
            {odeyenler.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </>
      ) : null}
      <label className="small" htmlFor="mh-belge">Makbuz / fatura</label>
      <select id="mh-belge" className="select" value={belge} onChange={(e) => setBelge(e.target.value)}>
        <option value="">Belirtilmedi</option>
        <option value="Var">Var</option>
        <option value="Bekleniyor">Bekleniyor</option>
        <option value="Yok">Yok</option>
      </select>
      <label className="small" htmlFor="mh-aciklama">Açıklama</label>
      <input id="mh-aciklama" className="input" value={aciklama} onChange={(e) => setAciklama(e.target.value)} />
      {nevi === "Masraf" ? <Anahtar etiket="Müvekkile yansıtılacak" acik={yansit} onDegis={setYansit} /> : null}
    </FormKabi>
  );
}
