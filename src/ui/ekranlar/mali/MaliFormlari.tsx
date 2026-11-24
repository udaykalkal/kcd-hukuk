import { useState, type FormEvent } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { bol, kurusOku, type Kurus } from "../../../cekirdek/para";
import { Pencere } from "../../ds";
import { useKomut } from "../../kancalar";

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

function Cerceve({ baslik, onKapat, onGonder, children, mesgul, dugme, hata }: { baslik: string; onKapat: () => void; onGonder: () => Promise<boolean>; children: React.ReactNode; mesgul: boolean; dugme: string; hata: string }) {
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (await onGonder()) onKapat();
  }
  return (
    <Pencere baslik={baslik} onKapat={onKapat} disKapatir={false}>
      <form aria-label={baslik} onSubmit={(e) => void gonder(e)}>
        {children}
        {hata ? <p className="small" role="alert">{hata}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={mesgul}>{dugme}</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

function MuvekkilSecimi({ id, muvekkiller, deger, onDegis }: { id: string; muvekkiller: Secenek[]; deger: string; onDegis: (v: string) => void }) {
  return (
    <>
      <label className="small" htmlFor={id}>Müvekkil</label>
      <select id={id} className="select" value={deger || (muvekkiller[0]?.kayit ?? "")} onChange={(e) => onDegis(e.target.value)}>
        {muvekkiller.map((x) => <option key={x.kayit} value={x.kayit}>{x.ad} · {x.kayit}</option>)}
      </select>
    </>
  );
}

/** The typed amount as kuruş, or the words that say why not. */
function tutarOku(metin: string): { kurus: Kurus } | { hata: string } {
  const k = kurusOku(metin.trim());
  return k.ok ? { kurus: k.deger } : { hata: hataMetni(k.kod) };
}

export interface TahsilatOn {
  muvekkil?: string;
  anlasma?: string;
  taksit?: string;
  dosya?: string;
  tutar?: string;
}

const YONTEM = [["", "Belirtilmedi"], ["havale", "Havale / EFT"], ["nakit", "Nakit"], ["kart", "Kredi kartı"], ["cek", "Çek / senet"]] as const;

/** "Tahsilat ekle", and "Ödendi" of one instalment (the same sheet, pre-filled): the lawyer picks the date and the way. */
export function TahsilatFormu({ muvekkiller, bugun, on, onKapat }: { muvekkiller: Secenek[]; bugun: string; on?: TahsilatOn; onKapat: () => void }) {
  const komut = useKomut();
  const [m, setM] = useState(on?.muvekkil ?? "");
  const [tarih, setTarih] = useState(bugun);
  const [tutar, setTutar] = useState(on?.tutar ?? "");
  const [yontem, setYontem] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [hata, setHata] = useState("");
  async function gonder(): Promise<boolean> {
    const t = tutarOku(tutar);
    if ("hata" in t) {
      setHata(t.hata);
      return false;
    }
    const y = await komut.calistir("tahsilatKaydet", { muvekkil: m || (muvekkiller[0]?.kayit ?? ""), tarih, net: t.kurus, ...(yontem ? { yontem } : {}), ...(aciklama.trim() ? { aciklama: aciklama.trim() } : {}), ...(on?.dosya ? { dosya: on.dosya } : {}), ...(on?.anlasma ? { anlasma: on.anlasma } : {}), ...(on?.taksit ? { taksit: on.taksit } : {}) });
    setHata("");
    return !!y && y.yanit.durum !== "reddedildi";
  }
  return (
    <Cerceve baslik="Tahsilat ekle" onKapat={onKapat} onGonder={gonder} mesgul={komut.calisiyor} dugme="Kaydet" hata={hata}>
      {on?.anlasma ? <p className="small muted">Anlaşma {on.anlasma} · taksit {on.taksit}</p> : null}
      <MuvekkilSecimi id="th-m" muvekkiller={muvekkiller} deger={m} onDegis={setM} />
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="th-tarih">Tarih</label>
          <input id="th-tarih" className="input" type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} />
        </div>
        <div>
          <label className="small" htmlFor="th-tutar">Tutar (TL)</label>
          <input id="th-tutar" className="input" inputMode="decimal" value={tutar} onChange={(e) => setTutar(e.target.value)} placeholder="12.500,00" />
        </div>
      </div>
      <label className="small" htmlFor="th-yontem">Ödeme şekli</label>
      <select id="th-yontem" className="select" value={yontem} onChange={(e) => setYontem(e.target.value)}>
        {YONTEM.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
      </select>
      <label className="small" htmlFor="th-aciklama">Açıklama</label>
      <input id="th-aciklama" className="input" value={aciklama} onChange={(e) => setAciklama(e.target.value)} />
    </Cerceve>
  );
}

const ANLASMA_TURU = [["dosya", "Dosya ücreti"], ["aylik", "Aylık danışmanlık"], ["basari", "Başarı / karşı vekâlet"], ["diger", "Arabuluculuk / diğer"]] as const;

/** "Anlaşma ekle": the total, the kind, and an even split into monthly instalments (the first one takes the extra kuruş). */
export function AnlasmaFormu({ muvekkiller, bugun, onKapat }: { muvekkiller: Secenek[]; bugun: string; onKapat: () => void }) {
  const komut = useKomut();
  const [m, setM] = useState("");
  const [tutar, setTutar] = useState("");
  const [tur, setTur] = useState<string>("dosya");
  const [adet, setAdet] = useState("1");
  const [ilk, setIlk] = useState(ayEkle(bugun, 1));
  const [hata, setHata] = useState("");
  async function gonder(): Promise<boolean> {
    const t = tutarOku(tutar);
    if ("hata" in t) {
      setHata(t.hata);
      return false;
    }
    const n = Number(adet);
    if (!Number.isInteger(n) || n < 1 || n > 120) {
      setHata("Taksit sayısı 1 ile 120 arasında olmalı.");
      return false;
    }
    const paylar = bol(t.kurus, n);
    const taksitler = paylar.map((tutarPay, i) => ({ vade: ayEkle(ilk, i), tutar: tutarPay }));
    const y = await komut.calistir("anlasmaKaydet", { muvekkil: m || (muvekkiller[0]?.kayit ?? ""), tutar: t.kurus, tur, taksitler });
    setHata("");
    return !!y && y.yanit.durum !== "reddedildi";
  }
  return (
    <Cerceve baslik="Anlaşma ekle" onKapat={onKapat} onGonder={gonder} mesgul={komut.calisiyor} dugme="Kaydet" hata={hata}>
      <MuvekkilSecimi id="ah-m" muvekkiller={muvekkiller} deger={m} onDegis={setM} />
      <label className="small" htmlFor="ah-tur">Tür</label>
      <select id="ah-tur" className="select" value={tur} onChange={(e) => setTur(e.target.value)}>
        {ANLASMA_TURU.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
      </select>
      <label className="small" htmlFor="ah-tutar">Toplam tutar (TL)</label>
      <input id="ah-tutar" className="input" inputMode="decimal" value={tutar} onChange={(e) => setTutar(e.target.value)} />
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="ah-adet">Taksit sayısı</label>
          <input id="ah-adet" className="input" inputMode="numeric" value={adet} onChange={(e) => setAdet(e.target.value)} />
        </div>
        <div>
          <label className="small" htmlFor="ah-ilk">İlk vade</label>
          <input id="ah-ilk" className="input" type="date" value={ilk} onChange={(e) => setIlk(e.target.value)} />
        </div>
      </div>
    </Cerceve>
  );
}

/** "Masraf ekle": an expense or an advance of one client. */
export function MasrafFormu({ muvekkiller, bugun, onKapat }: { muvekkiller: Secenek[]; bugun: string; onKapat: () => void }) {
  const komut = useKomut();
  const [m, setM] = useState("");
  const [tarih, setTarih] = useState(bugun);
  const [nevi, setNevi] = useState("Masraf");
  const [tutar, setTutar] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [hata, setHata] = useState("");
  async function gonder(): Promise<boolean> {
    const t = tutarOku(tutar);
    if ("hata" in t) {
      setHata(t.hata);
      return false;
    }
    const y = await komut.calistir("masrafEkle", { muvekkil: m || (muvekkiller[0]?.kayit ?? ""), tarih, nevi, tutar: t.kurus, ...(aciklama.trim() ? { aciklama: aciklama.trim() } : {}) });
    setHata("");
    return !!y && y.yanit.durum !== "reddedildi";
  }
  return (
    <Cerceve baslik="Masraf ekle" onKapat={onKapat} onGonder={gonder} mesgul={komut.calisiyor} dugme="Kaydet" hata={hata}>
      <MuvekkilSecimi id="mh-m" muvekkiller={muvekkiller} deger={m} onDegis={setM} />
      <label className="small" htmlFor="mh-nevi">Nevi</label>
      <select id="mh-nevi" className="select" value={nevi} onChange={(e) => setNevi(e.target.value)}>
        <option value="Masraf">Masraf</option>
        <option value="Avans">Avans</option>
      </select>
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="mh-tarih">Tarih</label>
          <input id="mh-tarih" className="input" type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} />
        </div>
        <div>
          <label className="small" htmlFor="mh-tutar">Tutar (TL)</label>
          <input id="mh-tutar" className="input" inputMode="decimal" value={tutar} onChange={(e) => setTutar(e.target.value)} />
        </div>
      </div>
      <label className="small" htmlFor="mh-aciklama">Açıklama</label>
      <input id="mh-aciklama" className="input" value={aciklama} onChange={(e) => setAciklama(e.target.value)} />
    </Cerceve>
  );
}
