import { useState, type FormEvent } from "react";
import { dosyaBul, dosyaSatirlari, durusmaSatirlari } from "../../../alan/dosya/sorgular";
import { SECILIR_DURUMLAR } from "../../../alan/dosya/sorguSecim";
import { gorunenMahkeme } from "../../../alan/yazim/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { SaatAlani, TarihAlani } from "../../ds";
import { useKomut, useOturum, useSorgu } from "../../kancalar";
import { TakvimSecimi, takvimBaslangici, takvimIstegi, type TakvimDegeri } from "../ortak/TakvimSecimi";
import { FormAlt, type YeniFormOz, formSonucu } from "../ortak/FormAlt";
import { YazimNotu } from "../ortak/YazimNotu";
import { alindi, redKodu } from "../../../oturum/kayitSonucu";
import { KisilerSecimi } from "../ortak/KisilerSecimi";
import { useYeni } from "../../app/yeniBaglam";
import { baslangicSecimi, secimEksik, SECIM_ISTEGI } from "../ortak/baglamSecimi";
import { DOSYA_KUTU } from "../../ikonHaritasi";
import { AramaliAlan } from "../ortak/AramaliAlan";

/** What the edit forms of a duruşma start from. */
export interface DurusmaIlk {
  tarih: string;
  saat: string;
  sekil: string;
  yer: string;
  not: string;
  /** Who is recorded as attending, when the hearing is edited. */
  katilan?: string;
  /** The record's calendar cell, when it is edited. */
  takvim?: string;
}

/** The refusal that a typed "Yine de kaydet" lifts: a Saturday, a Sunday, an odd hour or year. */
const OLAGAN_DISI = "durusma_olagan_disi";

/**
 * The fields of "Yeni duruşma" (Takvim kaydı sheet): which day and hour and how; the court, the parties and the subject
 * come from the dosya. The place that draws it brings the dosya (a drop-down on Takvim, the chosen card in "Yeni").
 */
/** A hearing's guests come from its "Katılan" cell; the line shows the person adding it as invited, so the choice names them. */
function kendimEkle(d: TakvimDegeri, kisa: string): TakvimDegeri {
  return kisa && !d.kisiler.includes(kisa) ? { ...d, kisiler: [kisa, ...d.kisiler] } : d;
}

export function DurusmaFormu({ dosya, simdi, ust, ilk, duzenle, onTarih, onBitti, onKapat, eksikNeden = "Önce hangi dosya olduğunu seçin." }: { dosya: string; simdi?: Date; ilk?: DurusmaIlk; duzenle?: { kayitNo: string; mod: "tarih" | "alan" }; onTarih?: () => void; /** The sentence shown while no dosya is chosen. */ eksikNeden?: string } & YeniFormOz) {
  const komut = useKomut();
  const [tarih, setTarih] = useState(ilk?.tarih ?? "");
  const [saat, setSaat] = useState(ilk?.saat ?? "");
  const [sekil, setSekil] = useState(ilk?.sekil || "Fiziki");
  const [katilan, setKatilan] = useState(ilk?.katilan ?? "");
  const [yer, setYer] = useState(ilk?.yer ?? "");
  const [not, setNot] = useState(ilk?.not ?? "");
  const [onayla, setOnayla] = useState(false);
  const [sor, setSor] = useState(false);
  const o = useOturum();
  const [takvim, setTakvim] = useState(() => takvimBaslangici("durusma", ilk?.takvim));
  const takvimGoster = !duzenle || duzenle.mod === "alan";
  // "Yine de kaydet" answers for the day and hour that were asked about: another one is asked about afresh
  const zamanDegis = (koy: (v: string) => void, eski: string) => (v: string) => {
    koy(v);
    if (v === eski) return;
    setSor(false);
    setOnayla(false);
  };

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (!duzenle && secimEksik("dosya", dosya)) return;
    if (duzenle) {
      const y = duzenle.mod === "tarih"
        ? await komut.calistir("durusmaTasi", { kayitNo: duzenle.kayitNo, tarih, saat, ...(onayla ? { kuskuOnay: true } : {}) })
        : await komut.calistir("durusmaAlanDuzenle", { kayitNo: duzenle.kayitNo, alanlar: { yer, sekil, not, ...(katilan && katilan !== (ilk?.katilan ?? "") ? { katilan: katilan.split(", ") } : {}), takvim: takvimIstegi("durusma", kendimEkle(takvim, o.profil?.kisa ?? ""), true) as string } });
      if (!y) return;
      if (redKodu(y)?.kod === OLAGAN_DISI) setSor(true);
      else if (alindi(y)) onBitti(formSonucu(y));
      return;
    }
    const y = await komut.calistir("durusmaEkle", { dosya, tarih, gecmisSor: true, ...(saat ? { saat } : {}), sekil, takvim: takvimIstegi("durusma", kendimEkle(takvim, o.profil?.kisa ?? ""), true) as string, ...(onayla ? { kuskuOnay: true } : {}) });
    if (!y) return;
    if (redKodu(y)?.kod === OLAGAN_DISI) setSor(true);
    else if (alindi(y)) {
      onBitti(formSonucu(y));
    }
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label={duzenle ? (duzenle.mod === "tarih" ? "Duruşmanın tarihini değiştir" : "Duruşmayı düzenle") : "Yeni duruşma"}>
      {ust}
      {!duzenle || duzenle.mod === "tarih" ? (
        <div className="pencere-2">
          <div>
            <label className="small" htmlFor="dk-tarih">Tarih</label>
            <TarihAlani id="dk-tarih" deger={tarih} onDegis={zamanDegis(setTarih, tarih)} {...(simdi ? { simdi } : {})} />
          </div>
          <div>
            <label className="small" htmlFor="dk-saat">Saat</label>
            <SaatAlani id="dk-saat" deger={saat} onDegis={(v) => zamanDegis(setSaat, saat)(v)} />
          </div>
        </div>
      ) : null}
      {duzenle?.mod === "alan" && onTarih ? (
        <p className="small">Gün ve saat ayrı değiştirilir. <button type="button" className="btn link" onClick={onTarih}>Tarihi değiştir</button></p>
      ) : null}
      {duzenle?.mod === "alan" ? (
        <>
          <label className="small" htmlFor="dk-yer">Mahkeme / yer</label>
          <input id="dk-yer" className="input" value={yer} onChange={(e) => setYer(e.target.value)} />
          <YazimNotu tur="durusma" alan="mahkeme" deger={yer} mevcut={ilk?.yer ?? ""} />
        </>
      ) : null}
      {!duzenle || duzenle.mod === "alan" ? (
        <>
          <label className="small" htmlFor="dk-sekil">Duruşma şekli</label>
          <select id="dk-sekil" className="select" value={sekil} onChange={(e) => setSekil(e.target.value)}>
            <option>Fiziki</option>
            <option>e-Duruşma</option>
          </select>
        </>
      ) : null}
      {duzenle?.mod === "alan" ? (
        <>
          <KisilerSecimi etiket="Katılan" deger={katilan} onDegis={setKatilan} />
          <label className="small" htmlFor="dk-not">Not</label>
          <input id="dk-not" className="input" value={not} onChange={(e) => setNot(e.target.value)} />
          <YazimNotu tur="durusma" alan="not" deger={not} mevcut={ilk?.not ?? ""} />
        </>
      ) : null}
      {takvimGoster ? <TakvimSecimi tur="durusma" yeni={!duzenle} dosya={dosya} gun={tarih || "x"} sorumlu={o.profil?.kisa ?? ""} deger={takvim} onDegis={setTakvim} /> : null}
      {sor ? <label className="small"><input type="checkbox" checked={onayla} onChange={(e) => setOnayla(e.target.checked)} /> Yine de kaydet</label> : null}
      <FormAlt dugme={duzenle ? "Kaydet" : "Duruşmayı kaydet"} mesgul={komut.calisiyor} devre={(sor && !onayla) || (!duzenle && !dosya) || (duzenle?.mod === "tarih" && !tarih)} ipucu={sor && !onayla ? "Devam etmek için “Yine de kaydet” kutusunu işaretleyin." : duzenle ? "Yeni günü yazın." : eksikNeden} onKapat={onKapat} />
    </form>
  );
}

/** "Yeni duruşma" on Takvim: the same fields, with a drop-down of the office's dosyalar above them. */
export function DurusmaEkleFormu({ onKapat, tarih, dosya: acikDosya }: { onKapat: () => void; tarih?: string; /** The dosya that is open, if any: the form starts on it. Otherwise it starts on nothing. */ dosya?: string }) {
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const dosyalar = okuma ? (["dava", "icra", "sorusturma"] as const).flatMap((t) => dosyaSatirlari(okuma, t).map((d) => Object.assign(d, { tur: t }))) : [];
  const [dosya, setDosya] = useState(baslangicSecimi(acikDosya));
  return (
    <DurusmaFormu
      dosya={dosya}
      eksikNeden={SECIM_ISTEGI.dosya}
      {...(tarih ? { ilk: { tarih, saat: "", sekil: "", yer: "", not: "" } } : {})}
      ust={<AramaliAlan id="dk-dosya" etiket="Dosya" bos="Dosya seçin" secenekler={dosyalar.map((d) => ({ id: d.kayit ?? "", ad: d.merci ? gorunenMahkeme(d.merci) : (d.muvekkil || d.kayit || ""), kod: d.kayit ?? "", ...DOSYA_KUTU[d.tur], ...(d.muvekkil && d.merci ? { ek: d.muvekkil } : {}) }))} deger={dosya} onDegis={setDosya} kodluYaz />}
      onBitti={onKapat}
      onKapat={onKapat}
    />
  );
}

const TURLER = ["Ertelendi", "Ara karar", "Karar", "Yapılamadı"] as const;
const trGunu = (iso: string): string => iso.split("-").reverse().join(".");

/**
 * "Duruşma sonucu" in one window (publish 1.14): what happened, the short summary and the next hearing with its day, its
 * hour (the old one shown, never copied unseen; empty when not known) and how it is held. One command on save (K-150).
 */
export function SonucFormu({ kayitNo, onKapat }: { kayitNo: string; onKapat: () => void }) {
  const komut = useKomut();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const eski = durusmaSatirlari(okuma?.durusmalar, okuma?.emekli).find((d) => d.kayit === kayitNo);
  const [tur, setTur] = useState<(typeof TURLER)[number]>("Ertelendi");
  // R-39: the "Karara çıktı" tick is offered only for a kind of file that can be in that status
  const kararaCikabilir = (() => {
    const d = okuma && eski?.dosya ? dosyaBul(okuma, eski.dosya) : null;
    return d ? SECILIR_DURUMLAR[d.tur].includes("Karara çıktı") : true;
  })();
  const [ozet, setOzet] = useState("");
  const [lehe, setLehe] = useState("");
  const [sonraki, setSonraki] = useState("");
  const [saat, setSaat] = useState(() => (eski?.saat ?? "").replace(/^(\d):/, "0$1:"));
  const [sekil, setSekil] = useState(() => eski?.sekil || "Fiziki");
  const [durumOnay, setDurumOnay] = useState(false);
  const [sor, setSor] = useState(false);
  // after an interim ruling or a judgment: what usually has to be written down next is offered
  const [sonrasi, setSonrasi] = useState(false);
  // which of the two was opened: the offer stays under the Yeni window, so the other one is still there when it closes
  const [acilan, setAcilan] = useState<readonly string[]>([]);
  const yeni = useYeni();

  async function kaydet(onayli: boolean) {
    const y = await komut.calistir("durusmaSonucGir", { kayitNo, tur, ozet, ...(tur === "Karar" && lehe ? { leheAleyhe: lehe } : {}), ...(sonraki ? { sonrakiTarih: sonraki, sonrakiSaat: saat, sonrakiSekil: sekil } : {}), ...(tur === "Karar" && durumOnay && kararaCikabilir ? { durumOnay: true } : {}), ...(onayli ? { kuskuOnay: true } : {}) });
    if (alindi(y)) {
      if (tur === "Karar" || tur === "Ara karar") setSonrasi(true);
      else onKapat();
    } else if (redKodu(y)?.kod === OLAGAN_DISI) setSor(true);
  }

  if (sonrasi) {
    const dosya = eski?.dosya ? { dosya: eski.dosya } : {};
    const ekle = (kalem: "Süre" | "Görev") => {
      setAcilan((a) => [...a, kalem]);
      yeni.ac(kalem, dosya);
    };
    return (
      <div className="pencere-form" role="group" aria-label="Sonraki adım">
        <p className="small" role="status">Sonuç kaydedildi. {tur === "Karar" ? "Kanun yolu süresini yazmayı unutmayın." : "Ara karar bir iş ya da kesin süre veriyorsa şimdi yazın."}</p>
        <div className="btn-row">
          <button type="button" className={`btn${acilan.length === 0 ? " primary" : ""}`} onClick={() => ekle("Süre")}>Süre ekle</button>
          <button type="button" className="btn" onClick={() => ekle("Görev")}>Görev ekle</button>
          <button type="button" className="btn ghost" onClick={onKapat}>{acilan.length === 0 ? "Gerekmiyor" : "Bitti"}</button>
        </div>
      </div>
    );
  }

  return (
    <form className="pencere-form" aria-label="Duruşma sonucu" onSubmit={(e) => { e.preventDefault(); void kaydet(false); }}>
      <fieldset>
        <legend>Ne oldu?</legend>
        {TURLER.map((t) => (
          <label key={t} className="small"><input type="radio" name="sonuc-tur" checked={tur === t} onChange={() => setTur(t)} /> {t}</label>
        ))}
      </fieldset>
      <label className="small" htmlFor="sf-ozet">Kısa özet</label>
      <input id="sf-ozet" className="input" value={ozet} onChange={(e) => setOzet(e.target.value)} />
      {tur === "Karar" ? (
        <>
          <label className="small" htmlFor="sf-lehe">Lehe / aleyhe</label>
          <select id="sf-lehe" className="select" value={lehe} onChange={(e) => setLehe(e.target.value)}>
            <option value="">—</option>
            <option>Lehe</option>
            <option>Kısmen</option>
            <option>Aleyhe</option>
          </select>
          {kararaCikabilir ? <label className="small"><input type="checkbox" checked={durumOnay} onChange={(e) => setDurumOnay(e.target.checked)} /> Dosya durumu "Karara çıktı" olsun</label> : null}
        </>
      ) : null}
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="sf-sonraki">Sonraki duruşma günü</label>
          <TarihAlani id="sf-sonraki" deger={sonraki} onDegis={(v) => { setSonraki(v); setSor(false); }} />
        </div>
        <div>
          <label className="small" htmlFor="sf-saat">Sonraki duruşma saati</label>
          <SaatAlani id="sf-saat" deger={saat} onDegis={(v) => { setSaat(v); setSor(false); }} />
        </div>
      </div>
      <label className="small" htmlFor="sf-sekil">Sonraki duruşma şekli</label>
      <select id="sf-sekil" className="select" value={sekil} onChange={(e) => setSekil(e.target.value)}>
        <option>Fiziki</option>
        <option>e-Duruşma</option>
      </select>
      <p className="small muted" role="status">{sonraki ? `Yeni duruşma: ${trGunu(sonraki)} · ${saat || "saat belli değil"} · ${sekil}` : "Gün girilmezse yeni duruşma açılmaz."}</p>
      <div className="btn-row">
        {sor ? <button type="button" className="btn primary" disabled={komut.calisiyor} onClick={() => void kaydet(true)}>Yine de kaydet</button> : <button type="submit" className="btn primary" disabled={komut.calisiyor}>Kaydet</button>}
        <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
      </div>
    </form>
  );
}
