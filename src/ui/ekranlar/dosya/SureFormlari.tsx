import { useEffect, useState, type FormEvent } from "react";
import { tebligGunuMu } from "../../../alan/asistan/sorgular";
import type { TebligTuru } from "../../../cekirdek/sure";
import { bugun } from "../../../cekirdek/tarih";
import { TarihAlani } from "../../ds";
import { tarihCoz } from "../../ds/TarihAlani";
import { useKomut, useOturum } from "../../kancalar";
import { TakvimSecimi, takvimBaslangici, takvimIstegi } from "../ortak/TakvimSecimi";
import { FormAlt, type YeniFormOz, formSonucu } from "../ortak/FormAlt";
import { SureAlanlari, SureSonucu, useSureHesap } from "./SureHesap";
import { alindi, reddedildi } from "../../../oturum/kayitSonucu";
import { KisiSecimi } from "../ortak/KisiSecimi";

/** What the edit form of a süre starts from. */
export interface SureIlk {
  baslik: string;
  sonGun: string;
  guvenli: string;
  /** The record's calendar cell, when it is edited. */
  takvim?: string;
  sorumlu?: string;
}

/** "Yeni süre", or with `duzenle` the correction of an existing one (its last day and safe day, by hand, with the reason). */
export function SureFormu({ ilk, duzenle, ...yeni }: { dosya: string; simdi: Date; ilk?: SureIlk; duzenle?: string; sure?: { tarih: string; baslik: string } } & YeniFormOz) {
  if (duzenle) return <SureDuzenleFormu kayitNo={duzenle} dosya={yeni.dosya} ilk={ilk} onBitti={yeni.onBitti} onKapat={yeni.onKapat} />;
  return <SureYeniFormu key={`${yeni.sure?.tarih ?? ""}|${yeni.sure?.baslik ?? ""}`} {...yeni} />;
}

/** The days of a süre are corrected by hand; the program says so by asking for the reason, which `sureBelirle` keeps on the row. */
function SureDuzenleFormu({ kayitNo, dosya, ilk, onBitti, onKapat }: { kayitNo: string; dosya: string; ilk: SureIlk | undefined; onBitti: YeniFormOz["onBitti"]; onKapat: () => void }) {
  const komut = useKomut();
  const [son, setSon] = useState(ilk?.sonGun ?? "");
  const [guvenli, setGuvenli] = useState(ilk?.guvenli ?? "");
  const [neden, setNeden] = useState("");
  const [sorumlu, setSorumlu] = useState(ilk?.sorumlu ?? "");
  const [takvim, setTakvim] = useState(() => takvimBaslangici("sure", ilk?.takvim));

  async function gonder(e: FormEvent) {
    e.preventDefault();
    const y = await komut.calistir("sureBelirle", { kayitNo, kaynak: "elle", sonGun: son, ...(guvenli ? { guvenli } : {}), neden: neden.trim(), ...(sorumlu && sorumlu !== ilk?.sorumlu ? { sorumlu } : {}), takvim: takvimIstegi("sure", takvim, true) as string });
    if (alindi(y)) onBitti(formSonucu(y));
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Süreyi düzenle">
      {ilk?.baslik ? <p className="small"><strong>{ilk.baslik}</strong></p> : null}
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="sd-son">Son gün</label>
          <TarihAlani id="sd-son" deger={son} onDegis={setSon} />
        </div>
        <div>
          <label className="small" htmlFor="sd-guvenli">Güvenli son gün</label>
          <TarihAlani id="sd-guvenli" deger={guvenli} onDegis={setGuvenli} />
        </div>
      </div>
      <KisiSecimi id="sd-sorumlu" etiket="Sorumlu" deger={sorumlu} onDegis={setSorumlu} />
      <label className="small" htmlFor="sd-neden">Neden değiştiriyorsunuz?</label>
      <input id="sd-neden" className="input" value={neden} onChange={(e) => setNeden(e.target.value)} />
      <TakvimSecimi tur="sure" dosya={dosya} gun={son} sorumlu={sorumlu} deger={takvim} onDegis={setTakvim} />
      <FormAlt dugme="Kaydet" mesgul={komut.calisiyor} devre={!son || neden.trim().length < 3} ipucu="Son günü ve değiştirme nedenini (en az 3 harf) yazın." onKapat={onKapat} />
    </form>
  );
}

/** "Yeni süre": the rule and the day of service give the last day, shown with its arithmetic before anything is saved. */
function SureYeniFormu({ dosya, simdi, sure, onBitti, onKapat }: { dosya: string; simdi: Date; sure?: { tarih: string; baslik: string } } & YeniFormOz) {
  const komut = useKomut();
  // 2.35 Y6: only prefill the day of service when the line or sentence explicitly states it is the day of service
  const tebligMi = sure ? tebligGunuMu(sure.baslik) : false;
  const yazilanGun = sure && tebligMi ? tarihCoz(sure.tarih) : "";
  const ileride = yazilanGun > bugun(simdi);
  const ilkGun = ileride ? "" : yazilanGun;
  const gunNotu = ileride ? "Tebliğ günü bugünden sonra olamaz. Tebliğ gününü belgeden girin."
    : sure && sure.tarih && !tebligMi ? "Bu tarih tebliğ günü olarak yazılmadı. Tebliğ gününü belgeden girin." : "";
  const h = useSureHesap(simdi, ilkGun ? { ilkBaslangic: ilkGun } : undefined);
  const girdi = h.girdi(dosya);
  const o = useOturum();
  const [takvim, setTakvim] = useState(() => takvimBaslangici("sure"));
  const [sorumlu, setSorumlu] = useState("");

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (!girdi) return;
    const y = await komut.calistir("sureBelirle", { ...girdi, ...(sorumlu ? { sorumlu } : {}), takvim: takvimIstegi("sure", takvim, true) as string });
    if (!y || reddedildi(y)) return;
    onBitti(formSonucu(y));
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Yeni süre">
      {sure?.baslik ? <p className="small muted">Cevaptan: {sure.baslik}</p> : null}
      <SureAlanlari h={h} {...(gunNotu ? { gunNotu } : {})} />
      <KisiSecimi id="sy-sorumlu" etiket="Sorumlu" deger={sorumlu} onDegis={setSorumlu} bos="Dosyanın avukatı" />
      <div className="yn-hesap">
        <button type="button" className="btn sm" disabled={!h.kuralId} onClick={h.hesapla}>Son günü hesapla</button>
      </div>
      <SureSonucu h={h} />
      <TakvimSecimi tur="sure" dosya={dosya} gun="x" sorumlu={o.profil?.kisa ?? ""} deger={takvim} onDegis={setTakvim} />
      <FormAlt dugme="Süreyi kaydet" mesgul={komut.calisiyor} devre={!dosya || !girdi} ipucu={dosya ? (h.tebligEksik ? "Tebliğ türünü seçin." : "Önce son günü hesaplayın.") : "Önce hangi dosya olduğunu seçin."} onKapat={onKapat} />
    </form>
  );
}

/** The channels of a tebligat as the command reads them; "Fiziki" and any word it does not know count as a paper service. */
const UETS = "uets".toLocaleUpperCase("en");
const KANALLAR: { ad: string; tur: TebligTuru }[] = [
  { ad: "Fiziki", tur: "fiziki" },
  { ad: UETS, tur: "uets" },
  { ad: "Tefhim", tur: "tefhim" },
  { ad: "Muhtar / kapıya yapıştırma", tur: "muhtar" },
];

/** "Yeni tebligat": the day it arrived, what it is about, the channel; the süre it starts can be calculated in the same go. */
export function TebligatFormu({ dosya, simdi, onBitti, onKapat }: { dosya: string; simdi: Date } & YeniFormOz) {
  const komut = useKomut();
  const [tarih, setTarih] = useState("");
  const [konu, setKonu] = useState("");
  const [kanal, setKanal] = useState("Fiziki");
  const [evrak, setEvrak] = useState(false);
  const tur = KANALLAR.find((k) => k.ad === kanal)?.tur ?? "fiziki";
  const h = useSureHesap(simdi, { baslangic: tarih, tebligat: tur });
  // a rule chosen under the arrival day proposes the süre: the last day is worked out at once and saved with the tebligat
  const sureli = h.kuralId !== "";
  const sure = sureli ? h.girdi(dosya) : null;
  const { kuralId, secilen, ivedi, tutuklu, hesapla } = h;
  useEffect(() => {
    if (kuralId && tarih && secilen?.n !== null && (secilen?.baslar !== "baska" || h.baslangic)) hesapla();
    // the calculation reads the values of this render; it runs again only when one of them changes
  }, [kuralId, tarih, tur, ivedi, tutuklu, h.baslangic]); // eslint-disable-line react-hooks/exhaustive-deps
  const o = useOturum();
  const [takvim, setTakvim] = useState(() => takvimBaslangici("sure"));

  async function gonder(e: FormEvent) {
    e.preventDefault();
    const y = await komut.calistir("tebligatKaydet", { dosya, tebligTarihi: tarih, konu, kanal, evrakKontrol: evrak, ...(sure ? { sure: { ...sure, takvim: takvimIstegi("sure", takvim, true) as string } } : {}) });
    if (!y || reddedildi(y)) return;
    onBitti(formSonucu(y));
  }

  const eksik = !dosya ? "Önce hangi dosya olduğunu seçin." : !tarih || !konu.trim() ? "Tebliğ gününü ve konusunu yazın." : !evrak ? "Evrakı kontrol ettiğinizi işaretleyin." : sureli && !sure ? "Süreyi hesaplayın ya da kuralı kaldırın." : "";

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Yeni tebligat">
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="tb-tarih">Tebliğ günü</label>
          <TarihAlani id="tb-tarih" deger={tarih} onDegis={setTarih} simdi={simdi} />
        </div>
        <div>
          <label className="small" htmlFor="tb-kanal">Nasıl geldi?</label>
          <select id="tb-kanal" className="select" value={kanal} onChange={(e) => setKanal(e.target.value)}>
            {KANALLAR.map((k) => <option key={k.ad} value={k.ad}>{k.ad}</option>)}
          </select>
        </div>
      </div>
      <label className="small" htmlFor="tb-konu">Konu</label>
      <input id="tb-konu" className="input" value={konu} onChange={(e) => setKonu(e.target.value)} />
      <label className="small"><input type="checkbox" checked={evrak} onChange={(e) => setEvrak(e.target.checked)} /> Evraktan kontrol ettim</label>
      {tarih ? (
        <>
          <p className="small muted">Bu tebliğden bir süre başlıyorsa kuralı seçin; son gün hesaplanır ve tebligatla birlikte kaydedilir.</p>
          <SureAlanlari h={h} tebligGizle />
          {sureli ? (
            <>
              <div className="yn-hesap">
                <button type="button" className="btn sm" onClick={h.hesapla}>Son günü hesapla</button>
              </div>
              <SureSonucu h={h} />
              <TakvimSecimi tur="sure" dosya={dosya} gun="x" sorumlu={o.profil?.kisa ?? ""} deger={takvim} onDegis={setTakvim} />
            </>
          ) : null}
        </>
      ) : null}
      <FormAlt dugme="Tebligatı kaydet" mesgul={komut.calisiyor} devre={eksik !== ""} ipucu={eksik} onKapat={onKapat} />
    </form>
  );
}
