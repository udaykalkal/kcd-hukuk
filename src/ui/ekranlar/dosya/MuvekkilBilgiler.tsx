import { useState, type FormEvent } from "react";
import { Kart } from "../../ds/ayarParcalari";
import { Pencere } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { YazimNotu } from "../ortak/YazimNotu";
import { KlasoruSimdiAc } from "./KlasoruSimdiAc";
import { klasorAdresi } from "./DriveListesi";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";

const YAZMA_KAPALI = YAZMA_YOK_NEDENI;

/** The editable fields: the command's field name, the sheet row's name, the label, and the name the writing rules know it by. */
const ALANLAR = [
  { komut: "ad", satir: "ad", etiket: "Ad / unvan", yazim: "ad" },
  { komut: "tel", satir: "telefon", etiket: "Telefon", yazim: "telefon" },
  { komut: "eposta", satir: "eposta", etiket: "E-posta", yazim: "eposta" },
  { komut: "adres", satir: "adres", etiket: "Adres", yazim: "adres" },
  { komut: "vkn", satir: "vergi", etiket: "Vergi no", yazim: "vkn" },
  { komut: "vergiDairesi", satir: "vergiDairesi", etiket: "Vergi dairesi", yazim: "vergiDairesi" },
  { komut: "yetkili", satir: "yetkili", etiket: "Yetkili kişi", yazim: "yetkili" },
  { komut: "iletisimNotu", satir: "iletisim", etiket: "İletişim notu", yazim: "iletisim" },
  { komut: "takma", satir: "digerAdlar", etiket: "Diğer adlar", yazim: "digerAdlar" },
] as const;

/** "Müvekkil bilgilerini düzenle": every field of the client that may be edited, saved one field at a time through the edit command. */
function BilgiDuzenle({ m, no, onKapat }: { m: Record<string, string>; no: string; onKapat: () => void }) {
  const komut = useKomut();
  const o = useOturum();
  const ilk = (k: string): string => m[k] ?? "";
  const [deger, setDeger] = useState<Record<string, string>>(() => ({ ...Object.fromEntries(ALANLAR.map((a) => [a.komut, ilk(a.satir)])), tur: ilk("tur"), sorumlu: ilk("sorumlu") }));
  const [onay, setOnay] = useState(false);
  const [onayli, setOnayli] = useState(false);
  const ekip = (o.magaza?.baglanti?.ekip ?? []).filter((e) => e.aktif).map((e) => e.kisa);
  const tuzel = deger.tur === "Tüzel kişi";

  const degisenler = [
    ...(deger.tur !== ilk("tur") && deger.tur ? [["tur", deger.tur] as const] : []),
    ...ALANLAR.filter((a) => (a.komut !== "vkn" || tuzel) && (deger[a.komut] ?? "") !== ilk(a.satir)).map((a) => [a.komut, deger[a.komut] ?? ""] as const),
    ...(deger.sorumlu !== ilk("sorumlu") ? [["sorumlu", deger.sorumlu ?? ""] as const] : []),
  ];

  async function gonder(e: FormEvent) {
    e.preventDefault();
    for (const [alan, v] of degisenler) {
      const y = await komut.calistir("muvekkilAlanDuzenle", { m: no, alan, deger: v, ...(onayli ? { kuskuOnay: true } : {}) });
      if (!y) return;
      if (y.yanit.durum === "reddedildi") {
        if (y.yanit.kod === "mukerrer_onay_gerekli") setOnay(true);
        return;
      }
    }
    onKapat();
  }

  const alan = (a: (typeof ALANLAR)[number]) => (
    <div key={a.komut}>
      <label className="small" htmlFor={`mb-${a.komut}`}>{a.etiket}</label>
      <input id={`mb-${a.komut}`} className="input" value={deger[a.komut] ?? ""} onChange={(e) => setDeger({ ...deger, [a.komut]: e.target.value })} />
      <YazimNotu tur="muvekkil" alan={a.yazim} deger={deger[a.komut] ?? ""} mevcut={ilk(a.satir)} />
    </div>
  );

  return (
    <Pencere baslik="Müvekkil bilgilerini düzenle" onKapat={onKapat} disKapatir={false}>
      <form onSubmit={(e) => void gonder(e)} aria-label="Müvekkil bilgilerini düzenle">
        {alan(ALANLAR[0])}
        <label className="small" htmlFor="mb-tur">Tür</label>
        <select id="mb-tur" className="select" value={deger.tur ?? ""} onChange={(e) => setDeger({ ...deger, tur: e.target.value })}>
          {ilk("tur") === "" ? <option value="">—</option> : null}
          <option>Gerçek kişi</option>
          <option>Tüzel kişi</option>
        </select>
        {ALANLAR.slice(1).filter((a) => a.komut !== "vkn" || tuzel).map(alan)}
        {ekip.length > 0 ? (
          <>
            <label className="small" htmlFor="mb-sorumlu">Sorumlu avukat</label>
            <select id="mb-sorumlu" className="select" value={deger.sorumlu ?? ""} onChange={(e) => setDeger({ ...deger, sorumlu: e.target.value })}>
              {!ekip.includes(deger.sorumlu ?? "") ? <option value={deger.sorumlu ?? ""}>{deger.sorumlu || "—"}</option> : null}
              {ekip.map((k) => <option key={k}>{k}</option>)}
            </select>
          </>
        ) : null}
        {onay ? <label className="small"><input type="checkbox" checked={onayli} onChange={(e) => setOnayli(e.target.checked)} /> Aynı adlı müvekkil var; yine de kaydet</label> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor || degisenler.length === 0 || (onay && !onayli)}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

const alan = (etiket: string, deger: string | undefined, sinif?: string) => (deger && deger.trim() ? [<dt key={`${etiket}-t`}>{etiket}</dt>, <dd key={`${etiket}-d`} {...(sinif ? { className: sinif } : {})}>{deger}</dd>] : null);

/**
 * Bilgiler: every fact of the client in one two-column definition grid (only the fields that hold a value); "Düzenle" opens the
 * edit window. The Drive folder and the free note close the list.
 */
export function BilgilerSekmesi({ m, no }: { m: Record<string, string>; no: string }) {
  const o = useOturum();
  const [duzen, setDuzen] = useState(false);
  const yazabilir = o.magaza !== null && o.profil !== null;
  const alanlar = [
    alan("Tür", m.tur),
    alan("Telefon", m.telefon, "num"),
    alan("E-posta", m.eposta),
    alan("Adres", m.adres),
    alan("Yetkili kişi", m.yetkili),
    alan("Vergi no", m.vergi, "num"),
    alan("Vergi dairesi", m.vergiDairesi),
    alan("Sorumlu", m.sorumlu),
    alan("Büro", m.buro),
    alan("Diğer adlar", m.digerAdlar),
    alan("İletişim notu", m.iletisim),
    alan("Pasif nedeni", m.pasifNedeni),
  ].filter(Boolean);
  return (
    <Kart
      baslik="Bilgiler"
      aciklama="Müvekkil kaydındaki bilgiler."
      dugmeler={<button type="button" className="btn" disabled={!yazabilir} title={yazabilir ? undefined : YAZMA_KAPALI} onClick={() => setDuzen(true)}>Düzenle</button>}
    >
      <dl className="muv-tanim">
        {alanlar}
        <dt>Drive klasörü</dt>
        <dd>{m.drive ? <a href={klasorAdresi(m.drive)} target="_blank" rel="noopener">Drive klasörü ↗</a> : <KlasoruSimdiAc muvekkil={no} />}</dd>
        <dt className="muv-genis-ad">Not</dt>
        <dd className="muv-tanim-not">{m.not || "Not yok."}</dd>
      </dl>
      {duzen ? <BilgiDuzenle m={m} no={no} onKapat={() => setDuzen(false)} /> : null}
    </Kart>
  );
}
