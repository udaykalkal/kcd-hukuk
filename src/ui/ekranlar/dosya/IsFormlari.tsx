import { useState, type FormEvent } from "react";
import { AlanHatasi, alanHataOzellikleri, TarihAlani } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { FormAlt, type YeniFormOz, formSonucu } from "../ortak/FormAlt";
import { TakvimSecimi, takvimBaslangici, takvimIstegi } from "../ortak/TakvimSecimi";
import { YazimNotu } from "../ortak/YazimNotu";
import { alindi, reddedildi } from "../../../oturum/kayitSonucu";

/** The values a form starts from when an existing record is edited, and which record that is. */
export interface DuzenOz<T> {
  ilk?: T;
  /** The kayıt no of the record being edited; the form then saves through the edit command. */
  duzenle?: string;
}

/** "Yeni görev": what is to be done and by which day. A görev is tied to a dosya when one is chosen, to nothing otherwise. With `duzenle` the same fields correct an existing görev. */
export function GorevFormu({ dosya, simdi, ilk, duzenle, onBitti, onKapat, ardisik, onArdisik }: { dosya: string; simdi?: Date } & DuzenOz<{ is: string; son: string; sorumlu?: string; saat?: string; not?: string; takvim?: string }> & YeniFormOz) {
  const komut = useKomut();
  const o = useOturum();
  const [is, setIs] = useState(ilk?.is ?? "");
  const [isHata, setIsHata] = useState("");
  const [son, setSon] = useState(ilk?.son ?? "");
  const [sorumlu, setSorumlu] = useState(ilk?.sorumlu ?? (duzenle ? "" : (o.profil?.kisa ?? "")));
  const [saat, setSaat] = useState(ilk?.saat ?? "");
  const [not, setNot] = useState(ilk?.not ?? "");
  const [takvim, setTakvim] = useState(() => takvimBaslangici("gorev", ilk?.takvim));
  const ekip = (o.magaza?.baglanti?.ekip ?? []).filter((e) => e.aktif).map((e) => e.kisa);
  // an old row may hold a value that is not a short name of the team (a full name): it stays selectable, marked as old
  const eskiDeger = duzenle && ilk?.sorumlu !== undefined && ilk.sorumlu !== "" && !ekip.includes(ilk.sorumlu) ? ilk.sorumlu : "";

  async function gonder(e: FormEvent) {
    e.preventDefault();
    // the empty field says so under itself, in words
    if (!is.trim()) {
      setIsHata("Ne yapılacağını yazın");
      return;
    }
    if (duzenle) {
      const d = await komut.calistir("gorevDuzenle", { gorev: duzenle, alanlar: { is, son, saat, not, ...(ilk?.sorumlu !== undefined && sorumlu !== ilk.sorumlu ? { sorumlu } : {}), ...(takvimIstegi("gorev", takvim, son !== "") !== undefined ? { takvim: takvimIstegi("gorev", takvim, son !== "") as string } : {}) } });
      if (alindi(d)) onBitti(formSonucu(d));
      return;
    }
    const y = await komut.calistir("gorevEkle", { is, ...(dosya ? { dosya } : {}), ...(son ? { son } : {}), ...(saat && son ? { saat } : {}), ...(sorumlu ? { sorumlu } : {}), ...(takvimIstegi("gorev", takvim, son !== "") !== undefined ? { takvim: takvimIstegi("gorev", takvim, son !== "") as string } : {}) });
    if (!y || reddedildi(y)) return;
    // "bir tane daha": the day stays, the words are asked again
    if (ardisik) setIs("");
    onBitti(formSonucu(y));
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label={duzenle ? "Görevi düzenle" : "Yeni görev"}>
      <label className="small" htmlFor="gf-is">Ne yapılacak?</label>
      <input id="gf-is" className="input" value={is} onChange={(e) => { setIs(e.target.value); setIsHata(""); }} {...alanHataOzellikleri("gf-is", isHata)} />
      <AlanHatasi id="gf-is" hata={isHata} />
      <YazimNotu tur="gorev" alan="gorev" deger={is} {...(ilk ? { mevcut: ilk.is } : {})} />
      <label className="small" htmlFor="gf-son">Son gün</label>
      <TarihAlani id="gf-son" deger={son} onDegis={setSon} {...(simdi ? { simdi } : {})} />
      <label className="small" htmlFor="gf-saat">Saat (isteğe bağlı)</label>
      <input id="gf-saat" className="input" type="time" disabled={!son} title={son ? undefined : "Önce son günü seçin."} value={saat} onChange={(e) => setSaat(e.target.value)} />
      {!duzenle || ilk?.sorumlu !== undefined ? (
        <>
          <label className="small" htmlFor="gf-sorumlu">Sorumlu</label>
          <select id="gf-sorumlu" className="select" value={sorumlu} onChange={(e) => setSorumlu(e.target.value)}>
            {duzenle && ilk?.sorumlu === "" ? <option value="">—</option> : null}
            {eskiDeger ? <option value={eskiDeger}>{eskiDeger} (eski kayıt)</option> : null}
            {ekip.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </>
      ) : null}
      {duzenle ? (
        <>
          <label className="small" htmlFor="gf-not">Not (isteğe bağlı)</label>
          <textarea id="gf-not" className="textarea" rows={3} value={not} onChange={(e) => setNot(e.target.value)} />
          <YazimNotu tur="gorev" alan="not" deger={not} {...(ilk ? { mevcut: ilk.not ?? "" } : {})} />
        </>
      ) : null}
      <TakvimSecimi tur="gorev" yeni={!duzenle} dosya={dosya} gun={son} sorumlu={duzenle ? sorumlu : (o.profil?.kisa ?? "")} deger={takvim} onDegis={setTakvim} />
      <FormAlt dugme={duzenle ? "Kaydet" : "Görevi kaydet"} mesgul={komut.calisiyor} onKapat={onKapat} ardisik={duzenle ? undefined : ardisik} onArdisik={duzenle ? undefined : onArdisik} />
    </form>
  );
}

/** "Yeni toplantı": a title, the day and the hour (the command stores a toplantı as a görev of that kind). */
export function ToplantiFormu({ dosya, simdi, ilk, duzenle, onBitti, onKapat, ardisik, onArdisik }: { dosya: string; simdi?: Date } & DuzenOz<{ baslik: string; tarih: string; saat: string; not: string; takvim?: string; sorumlu?: string }> & YeniFormOz) {
  const komut = useKomut();
  const [baslik, setBaslik] = useState(ilk?.baslik ?? "");
  const [tarih, setTarih] = useState(ilk?.tarih ?? "");
  const [saat, setSaat] = useState(ilk?.saat ?? "");
  const [yer, setYer] = useState("");
  const [not, setNot] = useState(ilk?.not ?? "");
  const [takvim, setTakvim] = useState(() => takvimBaslangici("toplanti", ilk?.takvim));
  const o = useOturum();
  const istek = takvimIstegi("toplanti", takvim, true) as string;

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (duzenle) {
      // a toplantı is a görev row of that kind: the görev command corrects it
      const d = await komut.calistir("gorevDuzenle", { gorev: duzenle, alanlar: { is: baslik, son: tarih, saat, not, takvim: istek } });
      if (alindi(d)) onBitti(formSonucu(d));
      return;
    }
    const y = await komut.calistir("toplantiEkle", { baslik, tarih, saat, takvim: istek, ...(dosya ? { dosya } : {}), ...(yer.trim() || not.trim() ? { not: [yer.trim() ? `Yer: ${yer.trim()}` : "", not.trim()].filter(Boolean).join(" — ") } : {}) });
    if (!y || reddedildi(y)) return;
    if (ardisik) {
      setBaslik("");
      setSaat("");
      setYer("");
      setNot("");
    }
    onBitti(formSonucu(y));
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label={duzenle ? "Toplantıyı düzenle" : "Yeni toplantı"}>
      <label className="small" htmlFor="tf-baslik">Toplantı</label>
      <input id="tf-baslik" className="input" value={baslik} onChange={(e) => setBaslik(e.target.value)} />
      <YazimNotu tur="toplanti" alan="gorev" deger={baslik} {...(ilk ? { mevcut: ilk.baslik } : {})} />
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="tf-tarih">Tarih</label>
          <TarihAlani id="tf-tarih" deger={tarih} onDegis={setTarih} {...(simdi ? { simdi } : {})} />
        </div>
        <div>
          <label className="small" htmlFor="tf-saat">Saat</label>
          <input id="tf-saat" className="input" type="time" value={saat} onChange={(e) => setSaat(e.target.value)} />
        </div>
      </div>
      {duzenle ? null : (
        <>
          <label className="small" htmlFor="tf-yer">Yer veya bağlantı</label>
          <input id="tf-yer" className="input" placeholder="Büro, adres ya da görüşme bağlantısı" value={yer} onChange={(e) => setYer(e.target.value)} />
        </>
      )}
      <label className="small" htmlFor="tf-not">Not</label>
      <input id="tf-not" className="input" value={not} onChange={(e) => setNot(e.target.value)} />
      <YazimNotu tur="toplanti" alan="not" deger={not} {...(ilk ? { mevcut: ilk.not } : {})} />
      <TakvimSecimi tur="toplanti" yeni={!duzenle} dosya={dosya} gun={tarih} sorumlu={ilk?.sorumlu ?? o.profil?.kisa ?? ""} deger={takvim} onDegis={setTakvim} />
      <FormAlt dugme={duzenle ? "Kaydet" : "Toplantıyı kaydet"} mesgul={komut.calisiyor} devre={!baslik.trim() || !tarih || !saat} ipucu="Toplantının adını, gününü ve saatini yazın." onKapat={onKapat} ardisik={duzenle ? undefined : ardisik} onArdisik={duzenle ? undefined : onArdisik} />
    </form>
  );
}

/** "Yeni not": the text, kept on the dosya or on the müvekkil it was chosen for. */
export function NotFormu({ dosya, muvekkil, ilk, duzenle, onBitti, onKapat, ardisik, onArdisik }: { dosya: string; muvekkil: string } & DuzenOz<{ metin: string }> & YeniFormOz) {
  const komut = useKomut();
  const [metin, setMetin] = useState(ilk?.metin ?? "");

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (duzenle) {
      const d = await komut.calistir("notDuzenle", { not: duzenle, metin });
      if (alindi(d)) onBitti(formSonucu(d));
      return;
    }
    const y = await komut.calistir("notEkle", dosya ? { dosya, metin } : { m: muvekkil, metin });
    if (!y || reddedildi(y)) return;
    if (ardisik) setMetin("");
    onBitti(formSonucu(y));
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label={duzenle ? "Notu düzenle" : "Yeni not"}>
      <label className="small" htmlFor="nf-metin">Not</label>
      <textarea id="nf-metin" className="textarea" rows={4} value={metin} onChange={(e) => setMetin(e.target.value)} />
      <YazimNotu tur="not" alan="not" deger={metin} {...(ilk ? { mevcut: ilk.metin } : {})} />
      <FormAlt dugme={duzenle ? "Kaydet" : "Notu kaydet"} mesgul={komut.calisiyor} devre={(!duzenle && !dosya && !muvekkil) || !metin.trim()} ipucu="Önce dosyayı veya müvekkili seçin, sonra notu yazın." onKapat={onKapat} ardisik={duzenle ? undefined : ardisik} onArdisik={duzenle ? undefined : onArdisik} />
    </form>
  );
}
