import { useEffect, useMemo, useRef, useState } from "react";
import { SABLON_TURLERI } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import type { SablonDosyasi } from "../../../servis/sablonKlasoru";
import { Ikon } from "../../app/Ikon";
import { useYeni } from "../../app/yeniBaglam";
import { Segment, Tablo, type TabloSutun } from "../../ds";
import { useBuro, useKomut, useOturum } from "../../kancalar";
import { AcilirMenu } from "../ortak/AcilirMenu";
import { boyutMetni, tarihMetni } from "./BelgeSecici";
import { SablonBos } from "./SablonBos";
import { sablonAdi } from "./sablonAdi";
import { useOfisSablonlari } from "./ofisSablonlari";

const kucuk = (s: string) => s.toLocaleLowerCase("tr");
const KULLANILAMAZ = "Bu tür şablon olarak kullanılamaz";
const EKLENEBILIR = ".docx,.udf,.txt";

/** The Şablonlar tab: the files of the template folder, live. With a büro chosen it is that büro's own folder, else the main one's. */
export function SablonSayfasi() {
  const { secili } = useBuro();
  const buro = secili && !secili.ana ? secili.kod : "";
  const s = useOfisSablonlari(buro);
  if (!s.kok) return <SablonBos />;
  return (
    <>
      {buro && kucuk(s.kok.buro) !== kucuk(buro) ? <p className="small muted">{buro} bürosunun ayrı şablon klasörü yok; ana büronun şablonları gösteriliyor.</p> : null}
      <SablonListesi key={s.kok.id} s={s} />
    </>
  );
}

function SablonListesi({ s }: { s: ReturnType<typeof useOfisSablonlari> }) {
  const { islem } = useOturum();
  const komut = useKomut();
  const yeni = useYeni();
  const [sorgu, setSorgu] = useState("");
  const [gizlenenGoster, setGizlenenGoster] = useState(false);
  const [tur, setTur] = useState<"" | keyof typeof SABLON_TURLERI>("");
  const [not, setNot] = useState<{ ton: "iyi" | "kotu"; metin: string } | null>(null);
  const [yukluyor, setYukluyor] = useState(false);
  const [ekleyebilir, setEkleyebilir] = useState(false);
  const dosyaKutusu = useRef<HTMLInputElement>(null);
  const kok = s.kok;
  useEffect(() => {
    let canli = true;
    void islem.drive().then((d) => canli && setEkleyebilir(d !== null));
    return () => {
      canli = false;
    };
  }, [islem]);

  const q = kucuk(sorgu.trim());
  const gorunen = useMemo(() => s.dosyalar.filter((d) => (gizlenenGoster || !s.gizli.includes(d.id)) && (tur === "" || d.tur === tur) && (!q || kucuk(sablonAdi(d.dosyaAdi)).includes(q) || kucuk(d.ad).includes(q))), [s.dosyalar, s.gizli, gizlenenGoster, q, tur]);
  const gizliSay = s.dosyalar.filter((d) => s.gizli.includes(d.id)).length;

  async function kaldir(d: SablonDosyasi) {
    await komut.calistir("ayarYaz", { anahtar: "sablonGizli", deger: JSON.stringify([d.id]) });
  }
  async function geriGetir(d: SablonDosyasi) {
    await komut.calistir("ayarYaz", { anahtar: "sablonGizli", deger: JSON.stringify(s.gizli.filter((x) => x !== d.id)), cikar: [d.id] });
  }

  async function ekle(f: File) {
    setNot(null);
    if (!kok) return;
    if (s.dosyalar.some((d) => kucuk(d.dosyaAdi) === kucuk(f.name))) {
      setNot({ ton: "kotu", metin: "Aynı adlı bir şablon klasörde zaten var; üzerine yazılmaz. Dosyanın adını değiştirip yeniden deneyin." });
      return;
    }
    setYukluyor(true);
    const drive = await islem.drive();
    const y = drive ? await drive.yukle({ ad: f.name, ust: kok.id, bayt: new Uint8Array(await f.arrayBuffer()), mime: f.type || "application/octet-stream" }) : null;
    setYukluyor(false);
    if (!y) setNot({ ton: "kotu", metin: "Drive’a ulaşılamadı." });
    else if (!y.ok) setNot({ ton: "kotu", metin: `Şablon eklenemedi: ${hataMetni(y.kod, y.p)}` });
    else {
      setNot({ ton: "iyi", metin: `“${f.name}” şablon klasörüne eklendi.` });
      s.yenile();
    }
  }

  const sutunlar: TabloSutun<SablonDosyasi>[] = [
    {
      id: "ad",
      baslik: "Şablon",
      satirBasi: true,
      hucre: (d) => (
        <span className={d.tur ? "sk-sablon-yan" : "sk-sablon-yan muted"}>
          <Ikon ad="file" sm />
          <span>{sablonAdi(d.dosyaAdi)}</span>
          {s.gizli.includes(d.id) ? <span className="small muted">listede gizli</span> : null}
        </span>
      ),
    },
    { id: "tur", baslik: "Tür", alta: true, hucre: (d) => (d.tur ? <span className="kapsul t-kum">{SABLON_TURLERI[d.tur]}</span> : <span className="small muted">{KULLANILAMAZ}</span>) },
    { id: "degisti", baslik: "Değişti", alta: true, hucre: (d) => tarihMetni(d.degisti) },
    { id: "boyut", baslik: "Boyut", alta: true, sag: true, hucre: (d) => boyutMetni(d.boyut) },
    {
      id: "islem",
      baslik: "",
      hucre: (d) =>
        s.gizli.includes(d.id) ? (
          <button type="button" className="btn sm" aria-label={`Geri getir: ${sablonAdi(d.dosyaAdi)}`} onClick={() => void geriGetir(d)}>Geri getir</button>
        ) : (
          <span className="sk-sablon-yan">
            <button type="button" className="btn link" aria-label={`Bununla yaz: ${sablonAdi(d.dosyaAdi)}`} disabled={d.tur === null} onClick={() => yeni.ac("Belge", { sablon: d.id })}>Bununla yaz</button>
            <AcilirMenu etiket="⋯" ad={`Diğer işlemler: ${sablonAdi(d.dosyaAdi)}`} sinif="btn icon">
              {(kapat) => (
                <>
                  <a role="menuitem" className="mi" href={`https://drive.google.com/file/d/${encodeURIComponent(d.id)}/view`} target="_blank" rel="noreferrer" onClick={() => kapat()}>Önizle</a>
                  <button type="button" role="menuitem" className="mi" title="Dosya Drive’da kalır" onClick={() => { kapat(); void kaldir(d); }}>Listeden kaldır</button>
                </>
              )}
            </AcilirMenu>
          </span>
        ),
    },
  ];

  return (
    <>
      {s.dosyalar.length > 0 ? (
        <Segment etiket="Şablon türü" tur="secim" deger={tur} onDegis={(v) => setTur(v as typeof tur)} secenekler={[{ id: "", ad: "Hepsi" }, ...(["docx", "udf", "txt", ...(s.dosyalar.some((d) => d.tur === "gdoc") ? ["gdoc"] : [])] as (keyof typeof SABLON_TURLERI)[]).map((k) => ({ id: k, ad: SABLON_TURLERI[k] }))]} />
      ) : null}
      <div className="bs-araclar">
        <input type="search" className="input" aria-label="Şablon ara" placeholder="Şablon ara" value={sorgu} onChange={(e) => setSorgu(e.target.value)} />
        <span className="small muted">{s.kullanilabilir.length} şablon · klasör: <a href={`https://drive.google.com/drive/folders/${kok?.id ?? ""}`} target="_blank" rel="noreferrer">{kok?.ad || "Şablonlar"}</a></span>
        <span className="bs-bosluk" />
        {gizliSay > 0 ? <button type="button" className="btn sm ghost" aria-pressed={gizlenenGoster} onClick={() => setGizlenenGoster(!gizlenenGoster)}>{gizlenenGoster ? "Gizlenenleri sakla" : `Gizlenenler (${gizliSay})`}</button> : null}
        {ekleyebilir && kok?.yazma ? (
          <>
            <input ref={dosyaKutusu} type="file" hidden accept={EKLENEBILIR} aria-label="Şablon dosyası seç" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void ekle(f); }} />
            <button type="button" className="btn sm" disabled={yukluyor} onClick={() => dosyaKutusu.current?.click()}><Ikon ad="plus" sm />{yukluyor ? "Ekleniyor…" : "Şablon ekle"}</button>
          </>
        ) : null}
        <button type="button" className="btn sm" disabled={s.durum === "yukleniyor"} onClick={s.yenile}><Ikon ad="yenile" sm />Yenile</button>
      </div>
      {not ? <p role={not.ton === "kotu" ? "alert" : "status"} className={not.ton === "kotu" ? "bs-hata" : "bs-bos"}>{not.metin}</p> : null}
      <div className="dl2-liste">
        {s.durum === "yukleniyor" && s.dosyalar.length === 0 ? <p role="status" className="bs-bos">Okunuyor…</p> : null}
        {s.durum === "hata" ? (
          <div className="empty kartta">
            <div className="art neutral"><Ikon ad="file" /></div>
            <h3>Şablon klasörü okunamadı</h3>
            <p role="alert">{s.hata}</p>
            <button type="button" className="btn" onClick={s.yenile}>Yeniden dene</button>
          </div>
        ) : null}
        {s.durum === "hazir" && s.dosyalar.length === 0 ? (
          <div className="empty kartta">
            <div className="art neutral"><Ikon ad="file" /></div>
            <h3>Klasörde şablon yok</h3>
            <p>Klasörde şablon yok; Word, UDF ya da metin dosyası bırakın.</p>
          </div>
        ) : null}
        {s.durum === "hazir" && s.dosyalar.length > 0 && gorunen.length === 0 ? (
          tur !== "" && !q ? (
            <p className="bs-bos">Bu türde şablon yok. <a href={`https://drive.google.com/drive/folders/${kok?.id ?? ""}`} target="_blank" rel="noreferrer">Şablon klasörü</a></p>
          ) : (
            <p className="bs-bos">Bu aramada şablon yok.</p>
          )
        ) : null}
        {gorunen.length > 0 ? <Tablo ad="sablonlar" etiket="Şablonlar" sutunlar={sutunlar} satirlar={gorunen} anahtar={(d) => d.id} /> : null}
      </div>
    </>
  );
}
