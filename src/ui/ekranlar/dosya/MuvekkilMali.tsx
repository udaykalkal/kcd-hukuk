import { useMemo, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { makbuzAdresi } from "../../../alan/mali/sorguMakbuz";
import type { Para } from "../../../alan/mali/tip";
import { csvMetni } from "../../../cekirdek/csv";
import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { eslesmemisListesi } from "../../../oturum/eslesmemisVeri";
import type { MuvekkilMalisi } from "../../../oturum/maliVeri";
import { Dugme, NedenSatiri, FormAlani, FormIzgara, Pencere, Rozet, SayiRozeti, Segment, TarihHucresi, useToast, type TintAilesi } from "../../ds";
import { KayitSatiri } from "./KayitSatiri";
import { useSorgu } from "../../kancalar";
import { AnlasmaFormu, MasrafFormu, TahsilatFormu } from "../mali/MaliFormlari";
import { csvIndir } from "../mali/MaliOrtak";
import { gunMetni, kurusMetni, paraMetni } from "../mali/maliDurum";
import { DosyaBaglantisi } from "./IsSatirlari";
import { TaksitPenceresi } from "../mali/TaksitPenceresi";
import { alinacakMasraf, bakiyeSeyri, MUV_DONEMLER, muvekkilEkstresi, type MuvDonem, type MuvMasraf, type MuvTahsilat } from "./MuvekkilMaliVeri";
import { ParaYazi } from "./MuvekkilParca";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";
import { NedenFormu } from "./NedenFormu";
import { alindi } from "../../../oturum/kayitSonucu";
import { useKomut } from "../../kancalar";

type Mali = MuvekkilMalisi;

const SAYFA = 10;
const DURUM_TON: Record<string, TintAilesi> = { "Ödendi": "green", "Gecikti": "red", "Bekliyor": "grey" };
const DURUM_AD: Record<string, string> = { "Ödendi": "Ödendi", "Gecikti": "Vadesi geçti", "Bekliyor": "Bekliyor" };
const BAKIYE_ACIKLAMA = "Bakiye: müvekkilin yatırdığı avans eksi ofisin ödediği masraf. Eksi ise müvekkil ofise borçludur.";
const kucuk = (s: string): string => s.toLocaleLowerCase("tr");

const GENEL_SOZCUK = new Set(["limited", "şirketi", "anonim", "sanayi", "ticaret", "tic", "san", "ltd", "şti", "a.ş", "a.ş.", "ve", "ile", "grup", "holding"]);

/**
 * The unmatched rows whose typed name resembles this client: the first distinctive word of the client's name (four letters or
 * more, not "Ltd" or "Sanayi") that some unmatched name contains. `sayi` is the rows of those names, `ara` the word the
 * Eşleşmemiş pop-up is opened with, so it lists the same names.
 */
export function benzerEslesmemis(ad: string, s: ReturnType<typeof eslesmemisListesi>): { sayi: number; ara: string } {
  const gruplar = s ? (["tahsilat", "masraf"] as const).flatMap((tur) => s.turler[tur]?.gruplar ?? []) : [];
  for (const w of kucuk(ad).split(/[\s;,]+/).filter((x) => x.length >= 4 && !GENEL_SOZCUK.has(x))) {
    const bulunan = gruplar.filter((g) => kucuk(g.etiket).includes(w));
    if (bulunan.length > 0) return { sayi: bulunan.reduce((n, g) => n + g.satir, 0), ara: w };
  }
  return { sayi: 0, ara: "" };
}

interface Kolon<T> {
  id: string;
  baslik: string;
  /** The cell's place on a phone: the title line, the amount, or the small line under the title. */
  yer: "ana" | "tutar" | "meta";
  sag?: boolean;
  /** Makes the heading a sort button; the key the rows are ordered by. */
  sirala?: (t: T) => string | number;
  goster: (t: T) => ReactNode;
}

/**
 * A real table of one kind of row: sortable headings, ten rows a page with the kit's pager, a totals row for the whole
 * period (not only the page), a focusable row that opens its detail. On a phone each row is two lines: title and meta at
 * the left, the amount at the right.
 */
function Tablo<T extends { id: string }>({ ad, kolonlar, satirlar, ilkSira, toplam, bos, onSec, anahtar }: { ad: string; kolonlar: readonly Kolon<T>[]; satirlar: readonly T[]; ilkSira: string; toplam?: ReactNode; bos: string; onSec?: (t: T) => void; anahtar: string }) {
  const [sira, setSira] = useState<{ id: string; azalan: boolean }>({ id: ilkSira, azalan: true });
  const [sayfa, setSayfa] = useState(0);
  const siraliKolon = kolonlar.find((k) => k.id === sira.id);
  const sirali = useMemo(() => {
    const f = siraliKolon?.sirala;
    if (!f) return [...satirlar];
    const y = sira.azalan ? -1 : 1;
    return [...satirlar].sort((a, b) => {
      const x = f(a);
      const z = f(b);
      return (typeof x === "number" && typeof z === "number" ? x - z : String(x).localeCompare(String(z))) * y || a.id.localeCompare(b.id);
    });
  }, [satirlar, siraliKolon, sira.azalan]);
  const sayfaSayisi = Math.max(1, Math.ceil(sirali.length / SAYFA));
  const simdiki = Math.min(sayfa, sayfaSayisi - 1);
  const bu = sirali.slice(simdiki * SAYFA, (simdiki + 1) * SAYFA);
  if (satirlar.length === 0) return <p className="muv-bos">{bos}</p>;
  const sec = (e: MouseEvent | KeyboardEvent, t: T) => {
    if (!onSec || (e.target as HTMLElement).closest("a, button")) return;
    onSec(t);
  };
  return (
    <div className="muv-tablo-kutu">
      <div className="tablo-kap muv-tablo-sar">
        <table className="ayar-tablo muv-tablo" aria-label={ad} data-anahtar={anahtar}>
          <thead>
            <tr>
              {kolonlar.map((k) => (
                <th key={k.id} className={`${k.sag ? "r " : ""}muv-h-${k.yer}`} aria-sort={k.sirala ? (sira.id === k.id ? (sira.azalan ? "descending" : "ascending") : "none") : undefined}>
                  {k.sirala ? (
                    <button type="button" className="th muv-sirala" onClick={() => { setSira(sira.id === k.id ? { id: k.id, azalan: !sira.azalan } : { id: k.id, azalan: true }); setSayfa(0); }}>
                      {k.baslik}<span aria-hidden="true">{sira.id === k.id ? (sira.azalan ? " ↓" : " ↑") : ""}</span>
                    </button>
                  ) : <div className="th">{k.baslik}</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bu.map((t) => (
              <tr key={t.id} {...(onSec ? { className: "acilir", tabIndex: 0, onClick: (e: MouseEvent) => sec(e, t), onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sec(e, t); } } } : {})}>
                {kolonlar.map((k) => <td key={k.id} className={`${k.sag ? "r " : ""}muv-h-${k.yer}`}>{k.goster(t)}</td>)}
              </tr>
            ))}
          </tbody>
          {toplam ? (
            <tfoot>
              <tr className="muv-toplam"><td colSpan={kolonlar.length}>{toplam}</td></tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      {sayfaSayisi > 1 ? (
        <div className="btn-row ayar-sayfa">
          <button type="button" className="btn ghost sm" disabled={simdiki === 0} onClick={() => setSayfa(simdiki - 1)}>Önceki</button>
          <span className="small">Sayfa {simdiki + 1} / {sayfaSayisi}</span>
          <button type="button" className="btn ghost sm" disabled={simdiki + 1 >= sayfaSayisi} onClick={() => setSayfa(simdiki + 1)}>Sonraki</button>
        </div>
      ) : null}
    </div>
  );
}

const Otomatik = ({ neden }: { neden: string }) => (neden ? <Rozet ton="blue" baslik={`Program bağladı: ${neden}`}>otomatik</Rozet> : null);
const tarihAnahtar = (t: { tarih: string; ay: string }): string => t.tarih || t.ay;

function TahsilatDetay({ t, onKapat }: { t: MuvTahsilat; onKapat: () => void }) {
  return (
    <Pencere baslik={`Tahsilat ${t.kayitNo}`} altBaslik={gunMetni(t.tarih, t.ay)} boyut="S" onKapat={onKapat} alt={<><a className="btn" href={`#mali?s=gelir&q=${encodeURIComponent(t.kayitNo)}`}>Mali sayfasında aç</a><button type="button" className="btn primary" onClick={onKapat}>Kapat</button></>}>
      <FormIzgara etiket="Ayrıntı" sinif="muv-ayrinti">
        <FormAlani etiket="Tutar"><ParaYazi metin={paraMetni({ [t.kod]: t.tutar })} /></FormAlani>
        <FormAlani etiket="Tarih">{gunMetni(t.tarih, t.ay) || "Tarih yok"}</FormAlani>
        {t.aciklama ? <><FormAlani etiket="Açıklama">{t.aciklama}</FormAlani></> : null}
        {t.dosyaNo ? <><FormAlani etiket="Dosya"><DosyaBaglantisi no={t.dosyaNo} /></FormAlani></> : null}
        {t.otomatik ? <><FormAlani etiket="Bağlantı">Program bağladı: {t.otomatik}</FormAlani></> : null}
      </FormIzgara>
    </Pencere>
  );
}

function MasrafDetay({ m, makbuz, onKapat }: { m: MuvMasraf; /** The address of its receipt in Drive, "" when none. */ makbuz: string; onKapat: () => void }) {
  return (
    <Pencere baslik={`${m.avans ? "Avans" : "Masraf"} ${m.kayitNo}`} altBaslik={gunMetni(m.tarih, m.ay)} boyut="S" onKapat={onKapat} alt={<><a className="btn" href={`#mali?s=masraf&q=${encodeURIComponent(m.kayitNo)}`}>Mali sayfasında aç</a><button type="button" className="btn primary" onClick={onKapat}>Kapat</button></>}>
      <FormIzgara etiket="Ayrıntı" sinif="muv-ayrinti">
        <FormAlani etiket="Tutar"><ParaYazi metin={kurusMetni(m.tutar)} /></FormAlani>
        <FormAlani etiket="Tarih">{gunMetni(m.tarih, m.ay) || "Tarih yok"}</FormAlani>
        {m.nevi ? <><FormAlani etiket="Nevi">{m.nevi}</FormAlani></> : null}
        {m.aciklama ? <><FormAlani etiket="Açıklama">{m.aciklama}</FormAlani></> : null}
        {m.dosyaNo ? <><FormAlani etiket="Dosya"><DosyaBaglantisi no={m.dosyaNo} /></FormAlani></> : null}
        <FormAlani etiket="Ödeyen">{m.odeyen}</FormAlani>
        {m.tahsil ? <><FormAlani etiket="Tahsil">{m.tahsil}</FormAlani></> : null}
        {m.otomatik ? <><FormAlani etiket="Bağlantı">Program bağladı: {m.otomatik}</FormAlani></> : null}
        {makbuz ? <FormAlani etiket="Makbuz"><a href={makbuz} target="_blank" rel="noreferrer">Makbuzu aç</a></FormAlani> : null}
      </FormIzgara>
    </Pencere>
  );
}


const tl = (k: number): string => `${liraMetni(k as Kurus)} TL`;
const donemAdi = (d: MuvDonem): string => MUV_DONEMLER.find((x) => x.id === d)?.ad ?? "";
const bosMetni = (d: MuvDonem, ne: string): string => (d === "tumu" ? `${ne} yok.` : `${donemAdi(d)} için ${ne} yok.`).replace(/^./, (c) => c.toLocaleUpperCase("tr"));

/** A balance in ink; when the client owes the office it says so in words and takes the Kiremit, never the colour alone. */
function Bakiye({ k }: { k: number }) {
  return (
    <span className={`muv-bakiye num${k < 0 ? " mali-eksi" : ""}`}>
      <ParaYazi metin={tl(k)} />
      {k < 0 ? <span className="muv-borclu"> müvekkil borçlu</span> : null}
    </span>
  );
}

/**
 * The Mali tab of the Müvekkil page: it opens on the client's statement, with no cards of its own (the page's strip already
 * carries the year's tahsilat and the masraf balance). The tahsilat table follows the period chips; the masraf table is the
 * whole ledger with a running balance, so its newest line is the balance the strip shows; the agreements close the tab.
 */
export function MaliSekmesi({ mali, no, ad = "", donem, onDonem, yazabilir, bugun }: { mali: Mali; no: string; ad?: string; donem: MuvDonem; onDonem: (d: MuvDonem) => void; yazabilir: boolean; bugun: string }) {
  const bildir = useToast();
  const [form, setForm] = useState<"tahsilat" | "masraf" | "anlasma" | null>(null);
  const [iptal, setIptal] = useState<string | null>(null);
  const [taksitNo, setTaksitNo] = useState<string | null>(null);
  const taksitlenen = mali.anlasmalar.find((a) => a.kayitNo === taksitNo);
  const komut = useKomut();
  const [detay, setDetay] = useState<{ tahsilat?: MuvTahsilat; masraf?: MuvMasraf } | null>(null);
  const e = useMemo(() => muvekkilEkstresi(mali.girdi, no, donem, bugun), [mali.girdi, no, donem, bugun]);
  const tumu = useMemo(() => (donem === "tumu" ? e : muvekkilEkstresi(mali.girdi, no, "tumu", bugun)), [mali.girdi, no, donem, bugun, e]);
  const benzerAnahtar = useSorgu((m) => { const b = benzerEslesmemis(ad, eslesmemisListesi(m)); return `${b.sayi}|${b.ara}`; }, [ad]);
  const benzer = { sayi: Number(benzerAnahtar.split("|")[0]), ara: benzerAnahtar.slice(benzerAnahtar.indexOf("|") + 1) };
  const g = e.grup;
  const bakiye = tumu.grup?.bakiye ?? 0;
  const secenekler = useMemo(() => [{ kayit: no, ad: ad || no }], [no, ad]);
  const seyir = useMemo(() => bakiyeSeyri(tumu.masraflar), [tumu.masraflar]);
  const bos = mali.anlasmaOkundu && mali.anlasmalar.length === 0 && mali.ekstre.tahsilat.length === 0 && mali.ekstre.gider.length === 0 && mali.ekstre.avans.length === 0;

  const topla = (l: readonly MuvTahsilat[]): Para => l.reduce<Para>((p, t) => ({ ...p, [t.kod]: (p[t.kod] ?? 0) + t.tutar }), {});
  const masrafToplam = tumu.masraflar.filter((m) => !m.avans).reduce((t, m) => t - m.tutar, 0);
  const avansToplam = tumu.masraflar.filter((m) => m.avans).reduce((t, m) => t + m.tutar, 0);

  const indir = () => {
    const satirlar: string[][] = [
      ...mali.anlasmalar.flatMap((a) => [["Anlaşma", a.kayitNo, "", a.dosya, a.tur, kurusMetni(a.tutar), `%${a.odenenOran} ödendi`], ...a.taksitler.map((t) => ["Taksit", `${a.kayitNo}/${t.no}`, gunMetni(t.vade), a.dosya, "", kurusMetni(t.tutar), DURUM_AD[t.durum] ?? t.durum])]),
      ...e.tahsilatlar.map((t) => ["Tahsilat", t.kayitNo, gunMetni(t.tarih, t.ay), t.dosyaNo, t.aciklama, paraMetni({ [t.kod]: t.tutar }), ""]),
      ...tumu.masraflar.map((m) => [m.avans ? "Avans" : "Masraf", m.kayitNo, gunMetni(m.tarih, m.ay), m.dosyaNo, [m.nevi, m.aciklama].filter(Boolean).join(" · "), kurusMetni(m.tutar), m.tahsil]),
      ["Toplam", "", "", "", `Tahsilat (${donemAdi(donem)})`, paraMetni(g?.tahsilat ?? {}), ""],
      ["Toplam", "", "", "", "Masraf", kurusMetni(masrafToplam), ""],
      ["Toplam", "", "", "", "Alınacak masraf", kurusMetni(alinacakMasraf(tumu.grup)), ""],
      ["Toplam", "", "", "", "Masraf bakiyesi", kurusMetni(bakiye), ""],
    ];
    csvIndir(`ekstre-${ad || "muvekkil"}.csv`.replace(/[\\/:*?"<>|\s]+/g, "-"), csvMetni(["Tür", "Kayıt", "Tarih", "Dosya", "Açıklama", "Tutar", "Durum"], satirlar));
    bildir({ metin: "Ekstre indirildi.", tur: "tamam" });
  };

  const yazmaIpucu = yazabilir ? undefined : YAZMA_YOK_NEDENI;
  return (
    <div className="muv-mali">
      {yazabilir ? null : <NedenSatiri neden={yazmaIpucu} />}
      {benzer.sayi > 0 ? (
        <p className="muv-uyari" role="status">
          Bu ada benzeyen {benzer.sayi} eşleşmemiş kayıt var · <a href={`#mali?s=gelir&p=eslesmemis&e=${encodeURIComponent(benzer.ara)}`}>Gözden geçir</a>
        </p>
      ) : null}

      {bos ? (
        <div className="muv-bos-kutu">
          <p>Bu müvekkil için anlaşma, tahsilat ya da masraf kaydı yok.</p>
          <Dugme tur="cerceveli" disabled={!yazabilir} onClick={() => setForm("tahsilat")}>Tahsilat ekle</Dugme>
          <Dugme tur="cerceveli" disabled={!yazabilir} onClick={() => setForm("masraf")}>Masraf ekle</Dugme>
          <Dugme tur="cerceveli" disabled={!yazabilir} onClick={() => setForm("anlasma")}>Anlaşma ekle</Dugme>
        </div>
      ) : (
        <>
          <section aria-label="Tahsilatlar" className="muv-bolum">
            <div className="muv-bolum-ust">
              <h3 className="card-t">Tahsilatlar<SayiRozeti n={e.tahsilatlar.length} /></h3>
              <Segment etiket="Dönem" tur="secim" secenekler={MUV_DONEMLER.map((d) => ({ id: d.id, ad: d.ad }))} deger={donem} onDegis={(id) => onDonem(id as MuvDonem)} />
              <span className="grow" />
              <Dugme tur="cerceveli" disabled={!yazabilir} onClick={() => setForm("tahsilat")}>Tahsilat ekle</Dugme>
              <Dugme tur="yazi" onClick={indir}>Ekstre indir</Dugme>
            </div>
            <Tablo<MuvTahsilat>
              ad="Tahsilatlar"
              anahtar="tahsilat"
              ilkSira="tarih"
              bos={bosMetni(donem, "tahsilat")}
              satirlar={e.tahsilatlar}
              onSec={(t) => setDetay({ tahsilat: t })}
              kolonlar={[
                { id: "tarih", baslik: "Tarih", yer: "meta", sirala: tarihAnahtar, goster: (t) => <TarihHucresi metin={gunMetni(t.tarih, t.ay) || "Tarih yok"} /> },
                { id: "aciklama", baslik: "Açıklama", yer: "ana", goster: (t) => <span className="muv-aciklama" title={t.aciklama}>{t.aciklama || <span className="muted">—</span>}<Otomatik neden={t.otomatik} /></span> },
                { id: "dosya", baslik: "Dosya", yer: "meta", goster: (t) => <span className="num"><DosyaBaglantisi no={t.dosyaNo} /></span> },
                { id: "tutar", baslik: "Tutar", yer: "tutar", sag: true, sirala: (t) => t.tutar, goster: (t) => <span className="muv-tutar num"><ParaYazi metin={paraMetni({ [t.kod]: t.tutar })} /></span> },
              ]}
              toplam={<span className="muv-toplam-ic"><span>Toplam · {e.tahsilatlar.length} kayıt · {donemAdi(donem)}</span><b className="num"><ParaYazi metin={e.tahsilatlar.length === 0 ? tl(0) : paraMetni(topla(e.tahsilatlar))} /></b></span>}
            />
          </section>

          {mali.masraf ? (
            <section aria-label="Masraflar" className="muv-bolum" id="muv-masraflar">
              <div className="muv-bolum-ust">
                <h3 className="card-t">Masraflar<SayiRozeti n={tumu.masraflar.length} /></h3>
                <span className="grow" />
                <Dugme tur="cerceveli" disabled={!yazabilir} onClick={() => setForm("masraf")}>Masraf ekle</Dugme>
              </div>
              <Tablo<MuvMasraf>
                ad="Masraflar"
                anahtar="masraf"
                ilkSira="tarih"
                bos="Masraf kaydı yok."
                satirlar={tumu.masraflar}
                onSec={(m) => setDetay({ masraf: m })}
                kolonlar={[
                  { id: "tarih", baslik: "Tarih", yer: "meta", sirala: tarihAnahtar, goster: (m) => <TarihHucresi metin={gunMetni(m.tarih, m.ay) || "Tarih yok"} /> },
                  { id: "nevi", baslik: "Nevi", yer: "ana", goster: (m) => <span className="muv-aciklama" title={[m.nevi, m.aciklama].filter(Boolean).join(" · ")}>{m.nevi || m.aciklama || <span className="muted">—</span>}{m.nevi && m.aciklama ? <span className="small muted"> · {m.aciklama}</span> : null}<Otomatik neden={m.otomatik} /></span> },
                  { id: "dosya", baslik: "Dosya", yer: "meta", goster: (m) => <span className="num"><DosyaBaglantisi no={m.dosyaNo} /></span> },
                  { id: "odeyen", baslik: "Ödeyen", yer: "meta", goster: (m) => <span>{m.odeyen}</span> },
                  { id: "tahsil", baslik: "Tahsil", yer: "meta", goster: (m) => (m.tahsil ? <Rozet ton={m.tahsil === "Alınacak" ? "orange" : "grey"}>{m.tahsil}</Rozet> : null) },
                  { id: "tutar", baslik: "Tutar", yer: "tutar", sag: true, sirala: (m) => m.tutar, goster: (m) => <span className="muv-tutar num">{m.avans ? "+ " : "− "}<ParaYazi metin={tl(Math.abs(m.tutar))} /></span> },
                  { id: "bakiye", baslik: "Bakiye", yer: "meta", sag: true, goster: (m) => <span className="num"><ParaYazi metin={tl(seyir.get(m.id) ?? 0)} /></span> },
                ]}
                toplam={
                  <span className="muv-toplam-ic" title={BAKIYE_ACIKLAMA}>
                    <span>Toplam · {tumu.masraflar.length} kayıt · avans <ParaYazi metin={tl(avansToplam)} /> · masraf <ParaYazi metin={tl(masrafToplam)} /></span>
                    <span>Bakiye <b><Bakiye k={bakiye} /></b></span>
                  </span>
                }
              />
            </section>
          ) : null}

          {taksitlenen ? <TaksitPenceresi anlasma={taksitlenen} onKapat={() => setTaksitNo(null)} /> : null}
          {iptal ? (
            <NedenFormu baslik={`Anlaşmayı iptal et · ${iptal}`} dugme="İptal et" tehlike konu={{ ikon: "coins", ton: "red", ad: `Anlaşma ${iptal}` }} kapanirKalir={{ baslik: "İptal olur", kapanir: "Anlaşma iptal edilir; ödeme planı geçersiz sayılır.", kalir: "Alınmış tahsilatlar ve masraflar silinmez." }} mesgul={komut.calisiyor} onKapat={() => setIptal(null)} onGonder={async (neden) => alindi(await komut.calistir("anlasmaSil", { kayitNo: iptal, neden }))} />
          ) : null}

          <section aria-label="Anlaşmalar" className="muv-bolum">
            <div className="muv-bolum-ust">
              <h3 className="card-t">Anlaşmalar<SayiRozeti n={mali.anlasmalar.length} /></h3>
              <span className="grow" />
              <Dugme tur="cerceveli" disabled={!yazabilir || !mali.anlasmaOkundu} onClick={() => setForm("anlasma")}>Anlaşma ekle</Dugme>
            </div>
            <Tablo<(typeof mali.anlasmalar)[number] & { id: string }>
              ad="Anlaşmalar"
              anahtar="anlasma"
              ilkSira=""
              bos={mali.anlasmaOkundu ? "Anlaşma yok." : "Anlaşma tablosu okunamadı."}
              satirlar={mali.anlasmalar.map((a) => ({ ...a, id: a.kayitNo }))}
              kolonlar={[
                { id: "tur", baslik: "Anlaşma", yer: "ana", goster: (a) => <span className="muv-aciklama">{a.tur || "Anlaşma"}{yazabilir ? <button type="button" className="btn link" aria-label={`Anlaşma ${a.kayitNo}: taksitleri düzenle`} onClick={() => setTaksitNo(a.kayitNo)}>taksitler</button> : null}{yazabilir ? <button type="button" className="btn link" aria-label={`Anlaşma ${a.kayitNo}: iptal et`} onClick={() => setIptal(a.kayitNo)}>İptal et</button> : null}</span> },
                { id: "dosya", baslik: "Dosya", yer: "meta", goster: (a) => <span className="num"><DosyaBaglantisi no={a.dosya} /></span> },
                {
                  id: "ilerleme",
                  baslik: "Ödenen",
                  yer: "meta",
                  goster: (a) => {
                    const odenen = a.taksitler.filter((t) => t.durum === "Ödendi").length;
                    return a.taksitler.length === 0 ? <span className="small muted">Taksit planı yok</span> : (
                      <span className="muv-ilerleme-kutu">
                        <span className="muv-ilerleme" role="progressbar" aria-label={`Anlaşma ${a.kayitNo}: ${odenen} / ${a.taksitler.length} taksit ödendi`} aria-valuemin={0} aria-valuemax={a.taksitler.length} aria-valuenow={odenen}>
                          <span style={{ width: `${Math.round((odenen * 100) / a.taksitler.length)}%` }} />
                        </span>
                        <span className="small num">{odenen} / {a.taksitler.length} taksit · %{a.odenenOran}</span>
                      </span>
                    );
                  },
                },
                {
                  id: "siradaki",
                  baslik: "Sıradaki taksit",
                  yer: "meta",
                  goster: (a) => {
                    const s = a.taksitler.filter((t) => t.durum !== "Ödendi").sort((x, y) => x.vade.localeCompare(y.vade))[0];
                    return s ? (
                      <span className="num">{gunMetni(s.vade) || "Vade yok"} · <ParaYazi metin={kurusMetni(s.tutar)} /> <Rozet ton={DURUM_TON[s.durum] ?? "grey"}>{DURUM_AD[s.durum] ?? s.durum}</Rozet></span>
                    ) : <span className="small muted">{a.taksitler.length > 0 ? "Bütün taksitler ödendi" : ""}</span>;
                  },
                },
                { id: "tutar", baslik: "Tutar", yer: "tutar", sag: true, goster: (a) => <span className="muv-tutar num"><ParaYazi metin={kurusMetni(a.tutar)} /></span> },
              ]}
            />
            {yazabilir && (mali.iptal ?? []).length > 0 ? (
              <ul className="lk-l" aria-label="İptal edilen anlaşmalar">
                {(mali.iptal ?? []).map((a) => (
                  <KayitSatiri
                    key={a.kayitNo}
                    ton="tas"
                    ikon="arsiv"
                    baslik={`${a.kayitNo} · ${a.tur || "Anlaşma"}`}
                    alt={<>İptal edildi · <ParaYazi metin={kurusMetni(a.tutar)} /></>}
                    eylemler={<Dugme tur="cerceveli" kucuk disabled={komut.calisiyor} onClick={() => void komut.calistir("anlasmaGeriGetir", { kayitNo: a.kayitNo })}>Geri getir</Dugme>}
                  />
                ))}
              </ul>
            ) : null}
          </section>
        </>
      )}

      {detay?.tahsilat ? <TahsilatDetay t={detay.tahsilat} onKapat={() => setDetay(null)} /> : null}
      {detay?.masraf ? <MasrafDetay m={detay.masraf} makbuz={makbuzAdresi(mali.girdi, detay.masraf.kayitNo)} onKapat={() => setDetay(null)} /> : null}
      {form === "tahsilat" ? <TahsilatFormu muvekkiller={secenekler} bugun={bugun} on={{ muvekkil: no }} onKapat={() => setForm(null)} /> : null}
      {form === "masraf" ? <MasrafFormu muvekkiller={secenekler} bugun={bugun} on={{ muvekkil: no }} onKapat={() => setForm(null)} /> : null}
      {form === "anlasma" ? <AnlasmaFormu muvekkiller={secenekler} bugun={bugun} on={{ muvekkil: no }} onKapat={() => setForm(null)} /> : null}
    </div>
  );
}
