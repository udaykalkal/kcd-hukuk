import { useState, type FormEvent } from "react";
import type { KomutYaniti } from "../../../oturum/komutKos";import type { YeniOn } from "../../app/yeniBaglam";
import { muvekkilBul, muvekkilSatirlari, pasifMi } from "../../../alan/dosya/sorgular";
import { SIFAT_SECENEKLERI } from "../../../alan/dosya/sorguSecim";
import { hataMetni } from "../../../cekirdek/hata";
import type { Sonuc } from "../../../cekirdek/yanit";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { dosyaKlasoruAc, klasorBasligi, muvekkilKlasoruAc, type KlasorSonucu } from "../../../servis/kayitKlasoru";
import { ilkBuro } from "../../../alan/buro/sorgular";
import { useBildirim, useBuro, useKomut, useOturum, useSorgu } from "../../kancalar";
import { BuroAlani, useYeniKayitBurosu } from "../ortak/Buro";
import { FormAlt, type YeniFormOz, formSonucu } from "../ortak/FormAlt";
import { YazimNotu } from "../ortak/YazimNotu";
import { KisiSecimi } from "../ortak/KisiSecimi";
import { baslangicSecimi, secimEksik, SECIM_ISTEGI } from "../ortak/baglamSecimi";
import { SecimAlani } from "../ortak/SecimAlani";
import { redKodu, reddedildi } from "../../../oturum/kayitSonucu";

const TURLER = [
  ["dava", "Dava", "Mahkeme"],
  ["icra", "İcra takibi", "İcra dairesi"],
  ["sorusturma", "Soruşturma", "Savcılık"],
  ["arabuluculuk", "Arabuluculuk", "Arabuluculuk bürosu"],
] as const;

type Onay = { kod: string; metin: string } | null;

/** The two refusals that a typed confirmation lifts (Q-17): the same dosya again, a conflict of interest. */
const ONAYLANIR = ["mukerrer_onay_gerekli", "catisma_onay_gerekli"];

/** What a form needs to send again with its confirmation: the refusal that asked for it, in the form's own words. */
function onayIste(y: KomutYaniti): Onay {
  const kod = redKodu(y)?.kod;
  return kod && ONAYLANIR.includes(kod)
    ? { kod, metin: kod === "mukerrer_onay_gerekli" ? "Bunun aynısı zaten var. Yine de aç" : "Çatışma uyarısı var. Yine de aç" }
    : null;
}

/** The number a command put in its activity line: "Dosya açıldı · D-0123" gives "D-0123". */
const yeniNo = (etkinlik: string | null): string => etkinlik?.split(" · ")[1]?.trim() ?? "";

/** Says what became of the Drive folder under the command's answer; a refusal never takes the saved record back. */
function klasorBildir(bildirim: ReturnType<typeof useBildirim>, s: Sonuc<KlasorSonucu>, nerede: string): void {
  if (s.ok) bildirim.ekle({ metin: `Klasör açıldı: ${s.deger.ad}${s.deger.bagli ? (s.deger.bekliyor ? " (bağlantı kayda birazdan yazılacak)" : "") : " (bağlantısı kayda yazılamadı)"}`, adres: s.deger.adres });
  else bildirim.ekle({ metin: `Kayıt eklendi; Drive klasörü açılamadı: ${hataMetni(s.kod, s.p)} ${nerede} yeniden deneyebilirsiniz.`, hata: true });
}

const secili = (v: string): string | undefined => (v.trim() ? v.trim() : undefined);

/** "Yeni dosya": the four kinds, the client, the court; the rest of the columns are filled later on the dosya page. */
export function YeniDosyaFormu({ onKapat, onBitti, on }: { onKapat: () => void; /** What the form starts filled in with. */ on?: YeniOn } & Partial<Pick<YeniFormOz, "onBitti" | "ardisik" | "onArdisik">>) {
  const komut = useKomut();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const muvekkiller = muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).filter((m) => !pasifMi(m.durum ?? ""));
  const [tur, setTur] = useState<(typeof TURLER)[number][0]>(TURLER.find((t) => t[0] === on?.tur)?.[0] ?? "dava");
  const [m, setM] = useState(baslangicSecimi(on?.muvekkil));
  const adayMi = muvekkiller.find((x) => x.kayit === m)?.durum?.trim() === "Aday";
  const [mahkeme, setMahkeme] = useState(on?.mahkeme ?? "");
  const [esas, setEsas] = useState(on?.esas ?? "");
  const [karsi, setKarsi] = useState(on?.karsi ?? "");
  const [sorumlu, setSorumlu] = useState(on?.sorumlu ?? "");
  const [aktifYap, setAktifYap] = useState(true);
  // the client's side: one optional choice for dava and icra; a follow-on file starts with the side it was given
  const [sifat, setSifat] = useState(on?.taraf ?? "");
  const sifatListesi: readonly string[] = tur === "dava" || tur === "icra" ? SIFAT_SECENEKLERI[tur] : [];
  const sifatSecili = sifatListesi.includes(sifat) ? sifat : "";
  const [onay, setOnay] = useState<Onay>(null);
  const [onayli, setOnayli] = useState(false);
  const [klasorde, setKlasorde] = useState(false);
  const o = useOturum();
  const bildirim = useBildirim();
  // the new file opens in the büro the lawyer works in; a follow-on file stays with the earlier one's, otherwise the client's
  const burosu = useBuro().burosu;
  const dosyaBuro = useYeniKayitBurosu((on?.devam ? burosu("dosya", on.devam) : undefined) ?? muvekkiller.find((x) => x.kayit === m)?.buro);
  const merci = TURLER.find((t) => t[0] === tur)?.[2] ?? "Mahkeme";

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (secimEksik("muvekkil", m)) return;
    const girdi = { ...(dosyaBuro.deger ? { buro: dosyaBuro.deger } : {}), ...(sorumlu ? { sorumlu } : {}), ...(adayMi && aktifYap ? { aktifYap: true } : {}), tur, m, mahkeme, ...(secili(esas) ? { esas: esas.trim() } : {}), ...(secili(karsi) ? { karsi: karsi.trim() } : {}), ...(on?.konu ? { konu: on.konu } : {}), ...(sifatSecili ? { sifat: sifatSecili } : {}), ...(onayli && onay?.kod === "mukerrer_onay_gerekli" ? { kuskuOnay: true } : {}), ...(onayli && onay?.kod === "catisma_onay_gerekli" ? { catismaOnay: true } : {}) };
    let y = await komut.calistir("dosyaAc", girdi);
    // an office sheet without the subject column must not stop a follow-on file: it starts without the subject (the linking note still names it)
    if (y && girdi.konu !== undefined && redKodu(y)?.kod === "sutun_yok" && redKodu(y)?.p?.sutun === "konu") {
      const { konu: _konu, ...konusuz } = girdi;
      void _konu;
      y = await komut.calistir("dosyaAc", konusuz);
    }
    // the side could not be stored (the office's table refuses the new column): the file still opens without it, and the lawyer is told where to add it
    let sifatYazilamadi = false;
    if (y && girdi.sifat !== undefined && redKodu(y)?.kod === "sutun_yok" && redKodu(y)?.p?.sutun === "sifat") {
      const { sifat: _sifat, ...sifatsiz } = girdi;
      void _sifat;
      y = await komut.calistir("dosyaAc", sifatsiz);
      sifatYazilamadi = y !== null && !reddedildi(y);
    }
    if (!y) return;
    if (sifatYazilamadi) bildirim.ekle({ metin: "Dosya açıldı; müvekkilin sıfatı kaydedilemedi. Dosya sayfasında Bilgiler sekmesinden yeniden deneyebilirsiniz.", hata: true });
    setOnay(onayIste(y));
    setOnayli(false);
    if (reddedildi(y)) return;
    const no = yeniNo(y.etkinlik);
    // a follow-on file (publish 1.33): each of the two says where the other is
    if (no && on?.devam) {
      // what the earlier file was: its court, number and subject, and the side the client holds now (the new court is a new one)
      const onceki = [on.devam, on.oncekiMerci, on.oncekiEsas, on.oncekiKonu, on.taraf ? `müvekkil artık ${on.taraf}` : ""].filter(Boolean).join(" · ");
      await komut.calistir("notEkle", { dosya: no, metin: `Önceki dosya: ${onceki}` });
      await komut.calistir("notEkle", { dosya: on.devam, metin: `Devam dosyası: ${no}` });
    }
    const kisi = muvekkiller.find((x) => x.kayit === girdi.m);
    if (o.belgeli && no && kisi) {
      setKlasorde(true);
      try {
        const s = await dosyaKlasoruAc(o.islem, { dosyaNo: no, baslik: klasorBasligi({ mahkeme, esas }), muvekkilNo: kisi.kayit ?? "", muvekkilAd: kisi.ad ?? "", buro: ilkBuro(kisi.buro), muvekkilKlasoru: kisi.drive ?? "" });
        klasorBildir(bildirim, s, "Dosya sayfasından");
      } finally {
        setKlasorde(false);
      }
    }
    if (onBitti) onBitti(formSonucu(y));
    else onKapat();
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Yeni dosya">
      {on?.devam ? <p className="small muted" role="note">Önceki dosya: {[on.devam, on.oncekiMerci, on.oncekiEsas, on.oncekiKonu].filter(Boolean).join(" · ")}{on.taraf ? ` · Müvekkil: ${on.taraf}` : ""}</p> : null}
      <label className="small" htmlFor="yd-tur">Tür</label>
      <select id="yd-tur" className="select" value={tur} onChange={(e) => setTur(e.target.value as typeof tur)}>
        {TURLER.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
      </select>
      <SecimAlani id="yd-m" etiket="Müvekkil" bos="Müvekkil seçin" secenekler={muvekkiller.map((x) => ({ deger: x.kayit ?? "", ad: `${x.ad} · ${x.kayit}` }))} deger={m} onDegis={setM} />
      <BuroAlani id="yd-buro" deger={dosyaBuro.deger} onDegis={dosyaBuro.sec} />
      <label className="small" htmlFor="yd-merci">{merci}</label>
      <input id="yd-merci" className="input" value={mahkeme} onChange={(e) => setMahkeme(e.target.value)} />
      <YazimNotu tur="dosya" alan="merci" deger={mahkeme} dosyaTuru={tur} />
      <label className="small" htmlFor="yd-esas">Esas no</label>
      <input id="yd-esas" className="input" value={esas} onChange={(e) => setEsas(e.target.value)} />
      <YazimNotu tur="dosya" alan="esas" deger={esas} />
      {adayMi ? <label className="small"><input type="checkbox" checked={aktifYap} onChange={(x) => setAktifYap(x.target.checked)} /> Müvekkili “Aktif” yap (şu an Aday)</label> : null}
      {sifatListesi.length ? (
        <>
          <label className="small" htmlFor="yd-sifat">Müvekkilin sıfatı</label>
          <select id="yd-sifat" className="select" value={sifatSecili} onChange={(e) => setSifat(e.target.value)}>
            <option value="">—</option>
            {sifatListesi.map((x) => <option key={x}>{x}</option>)}
          </select>
        </>
      ) : null}
      <KisiSecimi id="yd-sorumlu" etiket="Sorumlu avukat" deger={sorumlu} onDegis={setSorumlu} bos="Müvekkilin avukatı" />
      <label className="small" htmlFor="yd-karsi">Karşı taraf</label>
      <input id="yd-karsi" className="input" value={karsi} onChange={(e) => setKarsi(e.target.value)} />
      <YazimNotu tur="dosya" alan="karsi" deger={karsi} />
      {onay ? (
        <label className="small"><input type="checkbox" checked={onayli} onChange={(e) => setOnayli(e.target.checked)} /> {onay.metin}</label>
      ) : null}
      {klasorde ? <p role="status" className="small">Drive klasörü açılıyor…</p> : null}
      <FormAlt dugme="Dosyayı kaydet" mesgul={komut.calisiyor || klasorde} devre={m === "" || (onay !== null && !onayli)} ipucu={m === "" ? SECIM_ISTEGI.muvekkil : "Devam etmek için yukarıdaki kutuyu işaretleyin."} onKapat={onKapat} />
    </form>
  );
}

/** "Yeni müvekkil": name, kind, and the contact lines the lawyer has at hand. */
export function YeniMuvekkilFormu({ onKapat, onBitti, adOn = "" }: { onKapat: () => void; adOn?: string } & Partial<Pick<YeniFormOz, "onBitti" | "ardisik" | "onArdisik">>) {
  const komut = useKomut();
  const [ad, setAd] = useState(adOn);
  const [tur, setTur] = useState("Gerçek kişi");
  const [tel, setTel] = useState("");
  const [eposta, setEposta] = useState("");
  const [vkn, setVkn] = useState("");
  const [sorumlu, setSorumlu] = useState("");
  const [aday, setAday] = useState(false);
  const [onay, setOnay] = useState<Onay>(null);
  const [onayli, setOnayli] = useState(false);
  const [klasorde, setKlasorde] = useState(false);
  const o = useOturum();
  const bildirim = useBildirim();
  const muvBuro = useYeniKayitBurosu(undefined);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    const girdi = { ...(muvBuro.deger ? { buro: muvBuro.deger } : {}), ...(sorumlu ? { sorumlu } : {}), ...(aday ? { aday: true } : {}), ad, tur, ...(secili(tel) ? { tel: tel.trim() } : {}), ...(secili(eposta) ? { eposta: eposta.trim() } : {}), ...(tur === "Tüzel kişi" && secili(vkn) ? { vkn: vkn.trim() } : {}), ...(onayli ? { kuskuOnay: true } : {}) };
    const y = await komut.calistir("muvekkilEkle", girdi);
    if (!y) return;
    setOnay(onayIste(y));
    setOnayli(false);
    if (reddedildi(y)) return;
    const no = yeniNo(y.etkinlik);
    if (o.belgeli && no) {
      setKlasorde(true);
      try {
        const satir = muvekkilBul(izgaraGorunumu(ofisFotografi(o.islem.al().magaza)), no);
        const s = await muvekkilKlasoruAc(o.islem, { muvekkilNo: no, ad: ad.trim(), buro: ilkBuro(satir?.buro) });
        klasorBildir(bildirim, s, "Müvekkil sayfasından");
      } finally {
        setKlasorde(false);
      }
    }
    if (onBitti) onBitti(formSonucu(y));
    else onKapat();
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Yeni müvekkil">
      <label className="small" htmlFor="ym-ad">Ad / unvan</label>
      <input id="ym-ad" className="input" value={ad} onChange={(e) => setAd(e.target.value)} />
      <YazimNotu tur="muvekkil" alan="ad" deger={ad} />
      <label className="small" htmlFor="ym-tur">Tür</label>
      <select id="ym-tur" className="select" value={tur} onChange={(e) => setTur(e.target.value)}>
        <option>Gerçek kişi</option>
        <option>Tüzel kişi</option>
      </select>
      <BuroAlani id="ym-buro" deger={muvBuro.deger} onDegis={muvBuro.sec} />
      <label className="small" htmlFor="ym-tel">Telefon</label>
      <input id="ym-tel" className="input" value={tel} onChange={(e) => setTel(e.target.value)} />
      <YazimNotu tur="muvekkil" alan="telefon" deger={tel} />
      <label className="small" htmlFor="ym-eposta">E-posta</label>
      <input id="ym-eposta" className="input" value={eposta} onChange={(e) => setEposta(e.target.value)} />
      <YazimNotu tur="muvekkil" alan="eposta" deger={eposta} />
      {tur === "Tüzel kişi" ? (
        <>
          <label className="small" htmlFor="ym-vkn">Vergi no</label>
          <input id="ym-vkn" className="input" value={vkn} onChange={(e) => setVkn(e.target.value)} />
        </>
      ) : null}
      <label className="small"><input type="checkbox" checked={aday} onChange={(x) => setAday(x.target.checked)} /> Henüz müvekkil değil (Aday)</label>
      <KisiSecimi id="ym-sorumlu" etiket="Sorumlu avukat" deger={sorumlu} onDegis={setSorumlu} bos="Ben" />
      {onay ? (
        <label className="small"><input type="checkbox" checked={onayli} onChange={(e) => setOnayli(e.target.checked)} /> {onay.metin.replace("Bunun aynısı zaten var", "Aynı adlı müvekkil var")}</label>
      ) : null}
      {klasorde ? <p role="status" className="small">Drive klasörü açılıyor…</p> : null}
      <FormAlt dugme="Müvekkili kaydet" mesgul={komut.calisiyor || klasorde} devre={onay !== null && !onayli} ipucu="Devam etmek için yukarıdaki kutuyu işaretleyin." onKapat={onKapat} />
    </form>
  );
}
