import { Fragment, useState } from "react";
import { bugun as bugunIsoYap } from "../../../cekirdek/tarih";
import { isCezaHesabi } from "../../../servis/hesapIsCeza";
import { HESAP_MODULLERI } from "../../../servis/hesapModul";
import { AAUT, faizTablosu, hesaplaGoster, type FaizDonemGirdisi, type HesapAraci, type ResmiGirdi } from "../../../servis/hesapla";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { Ikon } from "../../app/Ikon";
import { Bolum, FormKarti, FormSatiri, Kapsul, ListeKarti, ListeSatiri, type ListeTon } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { DosyayaKaydet } from "./DosyayaKaydet";
import { GenelHesapSayfasi } from "./GenelHesap";
import { HESAP_GRUPLARI, hesapGrubu, hesapKarti } from "./katalog";
import { ModulSayfasi } from "./ModulSayfasi";
import { paragraf } from "./paragraf";
import { tabloDurumu } from "./tabloDurumu";

const BOS: Record<HesapAraci, Record<string, string>> = {
  aaut: { deger: "" },
  arabuluculuk: { tutar: "", taraf: "2" },
  bilirkisi: { saat: "" },
  gecikme: { kanun: "6183", ana: "", ay: "" },
  infaz: { ay: "" },
  asgari: { brut: "" },
  faiz: { ana: "", baslangic: "", bitis: "", tur: "yasal", oran: "" },
};

/** The colour bar of a field of law in the index. */
const GRUP_TONU: Record<string, ListeTon> = { "Usul ve genel": "deniz", "İcra ve iflas": "kiremit", "İş hukuku": "kum", Ceza: "sure", "Aile ve miras": "gul", "Kira ve taşınmaz": "yaprak", Tazminat: "gorev", Ticaret: "gok", "Vergi ve idare": "tas" };

/** Hesapla: an index by field of law; a card opens that calculator's own page. */
export function HesaplaKart({ tablo, gorunum, onTablolar, simdi }: { tablo: ResmiGirdi; gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date }) {
  const [acik, setAcik] = useState<string | null>(null);
  const [modul, setModul] = useState<string | null>(null);
  const secili = HESAP_MODULLERI.find((m) => m.id === modul);
  if (secili) return <ModulSayfasi modul={secili} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => setModul(null)} />;
  const genel = acik ? isCezaHesabi(acik) : undefined;
  if (genel) return <GenelHesapSayfasi tanim={genel} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => setAcik(null)} />;
  if (acik) return <HesapSayfasi arac={acik as HesapAraci} tablo={tablo} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => setAcik(null)} />;
  return (
    <div className="hk-indeks">
      {HESAP_GRUPLARI.filter((g) => g.var.length > 0 || HESAP_MODULLERI.some((m) => m.grup === g.ad)).map((g) => (
        <ListeKarti key={g.ad} baslik={g.ad} etiket={g.ad}>
          {g.var.map((k) => (
            <ListeSatiri key={k.id} ton={GRUP_TONU[g.ad] ?? "deniz"} baslik={k.ad} alt={k.ne} sag={<Ikon ad="chevR" sm />} onClick={() => setAcik(k.id)} />
          ))}
          {HESAP_MODULLERI.filter((m) => m.grup === g.ad).map((m) => (
            <ListeSatiri key={m.id} ton={GRUP_TONU[g.ad] ?? "deniz"} baslik={m.ad} alt={m.ne} sag={<><Kapsul ton="kum">Ofis onayı bekliyor</Kapsul><Ikon ad="chevR" sm /></>} onClick={() => setModul(m.id)} />
          ))}
        </ListeKarti>
      ))}
      <ListeKarti baslik="Yakında" etiket="Yakında" bilgi="Henüz hazır değil">
        {HESAP_GRUPLARI.filter((g) => g.yakinda.length > 0).map((g) => (
          <ListeSatiri key={g.ad} ton="tas" baslik={g.ad} alt={g.yakinda.join(" · ")} />
        ))}
      </ListeKarti>
    </div>
  );
}

function HesapSayfasi({ arac, tablo, gorunum, onTablolar, simdi, onGeri }: { arac: HesapAraci; tablo: ResmiGirdi; gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date; onGeri: () => void }) {
  const o = useOturum();
  const komut = useKomut();
  const [girdi, setGirdi] = useState(BOS);
  const [donem, setDonem] = useState<FaizDonemGirdisi[]>([{ gun: "", oran: "" }]);
  const [elleDonem, setElleDonem] = useState(false);
  const [kayitAcik, setKayitAcik] = useState(false);
  const [not, setNot] = useState("");
  const alan = girdi[arac];
  const sonuc = hesaplaGoster(arac, alan, tablo, arac === "faiz" && elleDonem ? donem : undefined);
  const gunIso = bugunIsoYap(simdi);
  const secenek = arac === "gecikme" ? (alan.kanun ?? "6183") : arac === "faiz" ? (alan.tur ?? "yasal") : "";
  const durum = tabloDurumu(arac, secenek, tablo, gorunum, gunIso);
  const kart = hesapKarti(arac);
  const baslik = kart?.ad ?? (arac === "aaut" ? AAUT : "");
  const yazabilir = o.magaza !== null && o.profil !== null;
  const metin = paragraf(baslik, sonuc, durum.tablolar.filter((t) => t.var).map((t) => t.satir));

  function yaz(ad: string, deger: string) {
    setNot("");
    setGirdi((once) => ({ ...once, [arac]: { ...once[arac], [ad]: deger } }));
  }

  function deger(ad: string, yedek?: string): string {
    return Object.prototype.hasOwnProperty.call(alan, ad) ? (alan[ad] ?? "") : (yedek ?? "");
  }

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(metin);
      setNot("Paragraf kopyalandı.");
    } catch {
      setNot("Kopyalanamadı. Metni seçip kopyalayın.");
    }
  }

  return (
    <section className="hk-sayfa" aria-label={baslik}>
      <div className="hk-ust">
        <button type="button" className="btn ghost sm" onClick={onGeri}>← Hesaplamalar</button>
        <h3 className="hk-baslik">{baslik}</h3>
        <span className="small muted">{hesapGrubu(arac)}</span>
      </div>
      <div className="hk-tablolar" role="group" aria-label="Kullanılan tablolar">
        {durum.tablolar.map((t) =>
          t.var ? (
            <p key={t.ad} className="hk-tablo small muted">{t.satir}{t.not ? ` · ${t.not}` : ""}</p>
          ) : (
            <p key={t.ad} className="hk-tablo hk-tablo-eksik small" role="status">
              {t.satir} · Resmî tablolar'dan yönetici girer <button type="button" className="btn link" onClick={onTablolar}>Resmî tablolar'ı aç</button>
            </p>
          ),
        )}
      </div>
      <div className="hk-iki">
        <FormKarti baslik="Bilgiler" etiket="Bilgiler">
          <Alanlar arac={arac} deger={deger} yaz={yaz} tablo={tablo} donem={donem} setDonem={setDonem} elleDonem={elleDonem} setElleDonem={setElleDonem} />
        </FormKarti>
        <Bolum baslik="Sonuç">
          <div className="hk-son" aria-live="polite">
            {sonuc.ok && sonuc.buyuk ? (
              <>
                <p className="hk-buyuk num">{sonuc.buyuk}</p>
                {sonuc.alt ? <p className="small muted">{sonuc.alt}</p> : null}
                {sonuc.ikinci ? (
                  <>
                    <p className="small muted hk-ikinci-ad">Anapara ile toplam</p>
                    <p className="hk-buyuk hk-ikinci num">{sonuc.ikinci}</p>
                    {sonuc.ikinciAlt ? <p className="small muted">{sonuc.ikinciAlt}</p> : null}
                  </>
                ) : null}
                <ol className="hk-adimlar">
                  {sonuc.adimlar.map((satir) => (
                    <li key={satir}>{satir}</li>
                  ))}
                </ol>
                {durum.tablolar.filter((t) => t.var).map((t) => <p key={t.ad} className="small muted">Dayanak: {t.satir}</p>)}
                <div className="btn-row hk-eylem">
                  <button type="button" className="btn" onClick={() => void kopyala()}>Paragraf olarak kopyala</button>
                  {yazabilir ? <button type="button" className="btn primary" onClick={() => setKayitAcik(true)}>Dosyaya kaydet</button> : null}
                </div>
                {not ? <p className="small muted" role="status">{not}</p> : null}
              </>
            ) : (
              <>
                {!durum.hazir ? <p className="hk-bos" role="status">Bu hesap için {durum.eksik.join(" ve ")} girilmemiş; yönetici Resmî tablolar'a girince burada sonuç görünür.</p> : null}
                {sonuc.metin ? <p className="err" role="status">{sonuc.metin}</p> : null}
                {durum.hazir && !sonuc.metin ? <p className="hk-bos muted">Soldaki bilgileri doldurun; sonuç adım adım burada görünür.</p> : null}
              </>
            )}
          </div>
        </Bolum>
      </div>
      {kayitAcik ? (
        <DosyayaKaydet
          baslik="Dosyaya kaydet"
          bugun={gunIso}
          onKapat={() => setKayitAcik(false)}
          kaydet={async (dosya) => {
            const y = await komut.calistir("notEkle", { dosya, metin });
            const tamam = y !== null && y.yanit.durum !== "reddedildi";
            if (tamam) setNot(`${dosya} dosyasına not olarak kaydedildi.`);
            return tamam;
          }}
        />
      ) : null}
    </section>
  );
}

function Alan({ ad, etiket, deger, yaz, not }: { ad: string; etiket: string; deger: string; yaz: (ad: string, deger: string) => void; not?: string }) {
  return (
    <FormSatiri etiket={etiket} htmlFor={`hk-${ad}`} not={not}>
      <input id={`hk-${ad}`} className="input" inputMode="decimal" value={deger} onChange={(e) => yaz(ad, e.target.value)} />
    </FormSatiri>
  );
}

function Alanlar({
  arac,
  deger,
  yaz,
  tablo,
  donem,
  setDonem,
  elleDonem,
  setElleDonem,
}: {
  arac: HesapAraci;
  deger: (ad: string, yedek?: string) => string;
  yaz: (ad: string, deger: string) => void;
  tablo: ResmiGirdi;
  donem: FaizDonemGirdisi[];
  setDonem: (d: FaizDonemGirdisi[]) => void;
  elleDonem: boolean;
  setElleDonem: (v: boolean) => void;
}) {
  if (arac === "aaut") {
    return (
      <>
        <Alan ad="deger" etiket="Dava değeri" deger={deger("deger")} yaz={yaz} not="Örnek 485.000,00" />
        <Alan ad="maktu" etiket="Maktu asgari ücret" deger={deger("maktu", tablo.aautMaktu)} yaz={yaz} not="Tarifenin asgari tutarı" />
        <Alan ad="oran" etiket="Nispi oran (%)" deger={deger("oran", tablo.aautOran)} yaz={yaz} not="Örnek 6 veya 6,5" />
      </>
    );
  }
  if (arac === "arabuluculuk") {
    return (
      <>
        <Alan ad="tutar" etiket="Uzlaşılan tutar" deger={deger("tutar")} yaz={yaz} not="Örnek 250.000,00" />
        <Alan ad="taraf" etiket="Taraf sayısı" deger={deger("taraf")} yaz={yaz} />
        <Alan ad="asgari" etiket="Asgari ücret" deger={deger("asgari", tablo.arbAsgari)} yaz={yaz} not="Tarifenin asgari tutarı" />
        <Alan ad="oran" etiket="Nispi oran (%)" deger={deger("oran", tablo.arbOran)} yaz={yaz} not="Örnek 6 veya 6,5" />
      </>
    );
  }
  if (arac === "bilirkisi") {
    return (
      <>
        <Alan ad="saat" etiket="Çalışma saati" deger={deger("saat")} yaz={yaz} not="Örnek 6 veya 1,5" />
        <Alan ad="taban" etiket="Taban ücret" deger={deger("taban", tablo.blkTaban)} yaz={yaz} />
        <Alan ad="saatUcreti" etiket="Saat ücreti" deger={deger("saatUcreti", tablo.blkSaat)} yaz={yaz} />
      </>
    );
  }
  if (arac === "gecikme") {
    return (
      <>
        <FormSatiri etiket="Kanun" htmlFor="hk-kanun">
          <select id="hk-kanun" className="select" value={deger("kanun") || "6183"} onChange={(e) => yaz("kanun", e.target.value)}>
            <option value="6183">6183 s. Kanun</option>
            <option value="VUK">VUK</option>
            <option value="5510">5510 s. Kanun</option>
          </select>
        </FormSatiri>
        <Alan ad="ana" etiket="Asıl alacak" deger={deger("ana")} yaz={yaz} not="Örnek 100.000,00" />
        <Alan ad="ay" etiket="Gecikilen ay" deger={deger("ay")} yaz={yaz} />
        <Alan ad="oran" etiket="Aylık oran (%)" deger={deger("oran", deger("kanun") === "VUK" ? tablo.gzVuk : deger("kanun") === "5510" ? tablo.gz5510 : tablo.gz6183)} yaz={yaz} not="Seçilen kanunun aylık oranı" />
      </>
    );
  }
  if (arac === "infaz") {
    return (
      <>
        <Alan ad="ay" etiket="Hapis cezası (ay)" deger={deger("ay")} yaz={yaz} not="Suç türüne göre oran değişir" />
        <Alan ad="oran" etiket="Koşullu salıverilme oranı (%)" deger={deger("oran", tablo.infazOran)} yaz={yaz} not="Örnek 50" />
      </>
    );
  }
  if (arac === "asgari") {
    return (
      <>
        <Alan ad="brut" etiket="Aylık brüt ücret" deger={deger("brut")} yaz={yaz} />
        <Alan ad="asgari" etiket="Brüt asgari ücret" deger={deger("asgari", tablo.asgariBrut)} yaz={yaz} />
        <Alan ad="tavan" etiket="Kıdem tazminatı tavanı" deger={deger("tavan", tablo.kidemTavan)} yaz={yaz} not="Boş bırakılırsa tavan gösterilmez" />
      </>
    );
  }
  const tur = deger("tur") || "yasal";
  return (
    <>
      <Alan ad="ana" etiket="Anapara" deger={deger("ana")} yaz={yaz} not="Örnek 485.000,00" />
      <Alan ad="baslangic" etiket="Başlangıç" deger={deger("baslangic")} yaz={yaz} not="Örnek 14.03.2025" />
      <Alan ad="bitis" etiket="Bitiş" deger={deger("bitis")} yaz={yaz} not="Örnek 22.11.2026" />
      <FormSatiri etiket="Faiz türü" htmlFor="hk-tur">
        <select id="hk-tur" className="select" value={tur} onChange={(e) => { yaz("tur", e.target.value); setElleDonem(false); setDonem([{ gun: "", oran: "" }]); }}>
          <option value="yasal">Yasal faiz</option>
          <option value="ticari">Ticari avans faizi</option>
          <option value="ttk">TTK m. 1530 · ticari temerrüt</option>
          <option value="elle">Elle oran</option>
        </select>
      </FormSatiri>
      {tur === "elle" ? <Alan ad="oran" etiket="Yıllık oran (%)" deger={deger("oran")} yaz={yaz} not="Örnek 24" /> : (
        <Donemler tur={tur} tablo={tablo} donem={donem} setDonem={setDonem} elleDonem={elleDonem} setElleDonem={setElleDonem} />
      )}
    </>
  );
}

function Donemler({
  tur,
  tablo,
  donem,
  setDonem,
  elleDonem,
  setElleDonem,
}: {
  tur: string;
  tablo: ResmiGirdi;
  donem: FaizDonemGirdisi[];
  setDonem: (d: FaizDonemGirdisi[]) => void;
  elleDonem: boolean;
  setElleDonem: (v: boolean) => void;
}) {
  const tablodan = faizTablosu(tur, tablo);
  const gorunen = elleDonem ? donem : tablodan.length > 0 ? tablodan : [{ gun: "", oran: "" }];

  function hucreYaz(i: number, anahtar: "gun" | "oran", deger: string) {
    const taban = gorunen.map((s) => ({ ...s }));
    const satir = taban[i] ?? { gun: "", oran: "" };
    taban[i] = { ...satir, [anahtar]: deger };
    setElleDonem(true);
    setDonem(taban);
  }

  return (
    <>
      {gorunen.map((satir, i) => (
        <Fragment key={`donem-${i}`}>
          <FormSatiri etiket={`Dönem ${i + 1} yürürlük`} htmlFor={`hk-donem-gun-${i}`}>
            <input id={`hk-donem-gun-${i}`} className="input" value={satir.gun} onChange={(e) => hucreYaz(i, "gun", e.target.value)} />
          </FormSatiri>
          <FormSatiri etiket={`Dönem ${i + 1} yıllık oran (%)`} htmlFor={`hk-donem-oran-${i}`}>
            <input id={`hk-donem-oran-${i}`} className="input" inputMode="decimal" value={satir.oran} onChange={(e) => hucreYaz(i, "oran", e.target.value)} />
          </FormSatiri>
        </Fragment>
      ))}
      <FormSatiri><button type="button" className="btn ghost sm" onClick={() => { setElleDonem(true); setDonem([...gorunen, { gun: "", oran: "" }]); }}>Dönem ekle</button></FormSatiri>
    </>
  );
}
