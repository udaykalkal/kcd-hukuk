import { useEffect, useRef, useState } from "react";
import { atifListeMetni, cevapIstemi, ekEtiketleriniAc, emsalSorgusu, gozdenGecirIstemi, gozlemleriOku, guclendirIstemi, guvenilirKaynaklar, ilgiliParca, KARAR_AZAMI, pasajSiniri, sablonaAykiri, surumleriSuz, yanitiCoz, type Gozlem, type Istem, type KararParca, type PasajSonucu, type Taslak } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import type { Oturum } from "../../../oturum/oturum";
import { asistanIste } from "../../../servis/asistanIste";
import type { IctihatPlug } from "../../../servis/ictihat";
import { kunyeGirdisi } from "./EmsalBul";

/** The actions of the Agent bar beyond rewriting one paragraph. */
type Is = "guclendir" | "cevap" | "gozden";
const ISLER: readonly { id: Is; ad: string }[] = [
  { id: "guclendir", ad: "İddiayı güçlendir" },
  { id: "cevap", ad: "Karşı tarafa cevap" },
  { id: "gozden", ad: "Taslağı gözden geçir" },
];

const GOZLEM_AD: Record<Gozlem["tur"], string> = { eksik: "Eksik", tutarsiz: "Tutarsız", dayanaksiz: "Dayanaksız" };
const GOZLEM_SIRA: readonly Gozlem["tur"][] = ["eksik", "tutarsiz", "dayanaksiz"];

/** After this many seconds of waiting the panel says the model is slow. */
const YAVAS_SN = 60;
/** Below this many results, or a best score under this, the search is tried once more with fewer words. */
const AZ_KARAR = 3;
const DUSUK_PUAN = 35;
/** At most this many decisions are read in full and sent; each is waited for this many seconds, two at a time. */
const KARAR_OKU_AZAMI = 3;
const KARAR_OKU_SN = 15;

/** What the bar needs from the window: the draft as it is now, the paper's selection, and the ways to change the paper. */
export interface SenaryoBaglam {
  oturum: Pick<Oturum, "al" | "modelSor" | "belgeMetni">;
  simdi: string;
  /** The İçtihat service; null when the program is not connected to one. */
  plug: IctihatPlug | null;
  taslak(): Taslak;
  /** The words selected in the paper now (or last), "" when none. */
  secilen(): string;
  /** The paragraph that last held the caret. */
  odakParagraf(): string | null;
  /** The facts the draft's dosya carries, only to check an answer against (never sent). */
  dosyaMetni: string;
  /** The dosya's own fields, only to derive the search words (the court, the subject, the parties to leave out). */
  dosya?: { konu?: string; mahkeme?: string; tur?: string; taraflar?: string[] };
  /** Puts a version into the paper: over the selection (`secili`), else over the paragraph (`degistir`) or as a new paragraph after the caret (`ekle`). */
  uygula(g: { tur: "degistir" | "ekle"; yeni: string; secili: string; paragrafId: string | null; ne: string }): boolean;
  geriAl(): void;
  /** Shows a paragraph and puts the caret in it. */
  git(id: string): void;
}

interface Karar {
  parca: KararParca;
  kimlik: string;
  secili: boolean;
  /** Why it was found: the score and the search words its text holds. */
  neden: string;
  /** The length of the full text, as the search said it. */
  uzunluk: number;
  /** The passages cut from its full text, once it was read. */
  pasaj?: PasajSonucu | undefined;
}

interface Surum {
  metin: string;
  uygulandi: boolean;
}

/** The court sources of the İçtihat service the search may be narrowed to. */
const KAYNAK_SECENEK: readonly { id: string; ad: string }[] = [
  { id: "", ad: "Tümü" },
  { id: "yargitay", ad: "Yargıtay" },
  { id: "danistay", ad: "Danıştay" },
  { id: "emsal", ad: "Emsal" },
];

type Durum = "bos" | "araniyor" | "karar" | "okuyor" | "soruyor" | "hazir";

/** Plain Turkish for a model failure, the same words the selection Agent uses. */
function hataSatiri(kod: string, p?: Record<string, string>): string {
  if (kod === "claude_durduruldu") return "Durduruldu.";
  if (kod === "anahtar_red" || kod === "anahtar_yok") return "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan anahtarınızı girin.";
  return hataMetni(kod as Parameters<typeof hataMetni>[0], p ?? {});
}

const kisalt = (t: string, n: number): string => (t.length > n ? `${t.slice(0, n)}…` : t);

/**
 * The extra actions of the Agent bar under the paper: strengthen the selected claim with the emsal the İçtihat search finds,
 * answer a paragraph of the other side, review the whole draft. It works on the draft in this page's memory (saved to
 * Drive or not) and writes nothing to a sheet or to Drive. Each answer is a proposal: Uygula puts it in, Geri al takes it out.
 */
/** The "Karşı tarafa cevap" action is built but hidden (owner 26.11: the free Agent box already writes a reply on request). Set to true to show it again; its UI tests are skipped meanwhile. */
export const CEVAP_ACIK = false;

export function BelgeSenaryo({ b }: { b: SenaryoBaglam }) {
  const [is, setIs] = useState<Is | null>(null);
  const [durum, setDurum] = useState<Durum>("bos");
  const [secili, setSecili] = useState("");
  const [paragrafId, setParagrafId] = useState<string | null>(null);
  const [karsi, setKarsi] = useState("");
  const [ifade, setIfade] = useState("");
  const [onerilenTerimler, setOnerilenTerimler] = useState<string[]>([]);
  const [daire, setDaire] = useState<string | null>(null);
  const [kaynakSecimi, setKaynakSecimi] = useState("");
  const ifadeKutusu = useRef<HTMLInputElement | null>(null);
  const [kararlar, setKararlar] = useState<Karar[]>([]);
  const [surumler, setSurumler] = useState<Surum[]>([]);
  const [gozlemler, setGozlemler] = useState<Gozlem[]>([]);
  const [ileti, setIleti] = useState("");
  const [yetersiz, setYetersiz] = useState<string | null>(null);
  const [gecen, setGecen] = useState(0);
  const kararGrubu = useRef<HTMLDivElement | null>(null);
  const [hata, setHata] = useState("");
  const [model, setModel] = useState("");
  const oneriTabani = useRef<Taslak["paragraflar"]|null>(null);
  const uygulananTaban = useRef<Taslak["paragraflar"]|null>(null);
  const [sonUygulanan, setSonUygulanan] = useState<number | null>(null);
  const durdurucu = useRef<AbortController | null>(null);
  const sira = useRef(0);

  function sifirla(yeni: Is | null) {
    sira.current += 1;
    durdurucu.current?.abort();
    setIs(yeni);
    setDurum("bos");
    setKararlar([]);
    setSurumler([]);
    setGozlemler([]);
    setIleti("");
    setYetersiz(null);
    setHata("");
    setModel("");
    setSonUygulanan(null);
    const s = b.secilen().trim();
    setSecili(s);
    setParagrafId(b.odakParagraf());
    // the other side's paragraph starts from what is selected; the lawyer may paste another over it
    setKarsi(yeni === "cevap" ? s : "");
    if (yeni === "guclendir") oner(s, b.odakParagraf());
  }

  /** Derives the search words from the selection (or the caret's paragraph) and the draft around it; the lawyer may change them. */
  function oner(secim: string, odak: string | null) {
    const t = b.taslak();
    const i = t.paragraflar.findIndex((p) => (secim ? p.metin.includes(secim) : p.id === odak));
    const hedef = secim || t.paragraflar[i]?.metin || "";
    const cevre = i >= 0 ? t.paragraflar.slice(Math.max(0, i - 2), i + 3).map((p) => p.metin) : [];
    const r = emsalSorgusu(hedef, {
      tur: t.sablon,
      baslik: t.ad,
      ...(b.dosya?.mahkeme ? { mahkeme: b.dosya.mahkeme } : {}),
      ...(b.dosya?.konu ? { konu: b.dosya.konu } : {}),
      ...(b.dosya?.tur ? { davaTuru: b.dosya.tur } : {}),
      basliklar: t.paragraflar.filter((p) => p.rol === "baslik" || p.rol === "bolum").map((p) => p.metin),
      cevre,
      taraflar: b.dosya?.taraflar ?? [],
    });
    setIfade(r.sorgu);
    setOnerilenTerimler(r.terimler);
    setDaire(r.mahkeme ?? null);
    setKaynakSecimi(r.kaynak);
    if (!r.sorgu) setTimeout(() => ifadeKutusu.current?.focus(), 0);
  }

  const norm = (x: string): string => x.toLocaleLowerCase("tr");
  /** The suggested parts still in the box: a chip goes when the lawyer deletes its words. */
  const cipler = onerilenTerimler.filter((t) => norm(ifade).includes(norm(t)));
  function cipiCikar(t: string) {
    const i = norm(ifade).indexOf(norm(t));
    if (i >= 0) setIfade((ifade.slice(0, i) + ifade.slice(i + t.length)).replace(/\s+/g, " ").trim());
  }

  const hedefMetin = (): string => secili || b.taslak().paragraflar.find((p) => p.id === paragrafId)?.metin || "";

  /** Sends one prompt through the model the selection Agent uses. Returns the answer text, or sets the error line. */
  async function sor(istem: Istem, bu: number): Promise<{ metin: string; model: string } | null> {
    const kes = new AbortController();
    durdurucu.current = kes;
    setDurum("soruyor");
    try {
      const s = await asistanIste(b.oturum, { is: "emsal", soru: istem.soru, belgeler: [], dosya:b.taslak().dosyaNo, acikBelge:{ad:b.taslak().ad,metin:b.taslak().paragraflar.map(p=>p.metin).join("\n")}, ekKaynaklar: istem.ekKaynaklar }, b.simdi, { sinyal: kes.signal });
      if (bu !== sira.current) return null;
      if (s.durum === "yanit") return { metin: s.metin, model: s.model };
      setHata(s.durum === "okunamadi" ? "Belge okunamadı; istek gönderilmedi." : hataSatiri(s.kod, s.p));
      return null;
    } finally {
      durdurucu.current = null;
    }
  }

  /**
   * The sources a version is checked against: the draft, the dosya, the lawyer's own words and the künye of the chosen decisions.
   * Never the text of a decision, a document or the other side's paragraph (audit M-05): that text may be hostile.
   */
  const kaynaklar = (ek: readonly string[]): string[] => guvenilirKaynaklar({ dosya: b.dosyaMetni, taslak: b.taslak().paragraflar.map((p) => p.metin).join("\n"), ifade, kunyeler: ek });

  async function kararlariBul() {
    const bu = (sira.current += 1);
    setHata("");
    setIleti("");
    if (!b.plug) {
      setIleti("İçtihat kapalı; önce açın.");
      return;
    }
    const q = ifade.replace(/\s+/g, " ").trim().slice(0, 200);
    if (!q) {
      setIleti("Aranacak ifade bulunamadı; yazın.");
      ifadeKutusu.current?.focus();
      return;
    }
    setDurum("araniyor");
    const taban = { q, limit: KARAR_AZAMI, ...(kaynakSecimi ? { kaynak: [kaynakSecimi] } : {}) };
    let r = await b.plug.ara({ ...taban, ...(daire ? { mahkeme: daire } : {}) });
    // the chamber the paper implies is only a hint: when it finds nothing the search is made again without it
    if (r.ok && r.deger.length === 0 && daire && bu === sira.current) r = await b.plug.ara(taban);
    if (bu !== sira.current) return;
    if (!r.ok) {
      setDurum("bos");
      setIleti("İçtihat kapalı; önce açın.");
      return;
    }
    let genisletildi = false;
    const enIyi = (l: readonly { puan?: number }[]): number => Math.max(0, ...l.map((k) => k.puan ?? 100));
    // too few results, or only weak ones: once more with the two strongest terms
    const genis = cipler.slice(0, 2).join(" ") || q.split(" ").slice(0, 2).join(" ");
    if ((r.deger.length < AZ_KARAR || enIyi(r.deger) < DUSUK_PUAN) && genis && norm(genis) !== norm(q)) {
      const r2 = await b.plug.ara({ ...taban, q: genis });
      if (bu !== sira.current) return;
      if (r2.ok && (r2.deger.length > r.deger.length || (r2.deger.length > 0 && enIyi(r2.deger) > enIyi(r.deger)))) {
        r = r2;
        genisletildi = true;
      }
    }
    const kelimeler = (cipler.length ? cipler : q.split(" ")).filter((t) => t.length > 2);
    const liste = r.deger.slice(0, KARAR_AZAMI).map((k, n) => {
      const metin = norm(k.parca);
      const eslesen = kelimeler.filter((t) => norm(t).split(" ").every((w) => metin.includes(w.slice(0, 5))));
      const neden = [k.puan !== undefined ? `Arama puanı ${k.puan}` : "", eslesen.length ? `Eşleşen: ${eslesen.join(", ")}` : ""].filter(Boolean).join(" · ");
      return { kimlik: k.kimlik, secili: n < KARAR_OKU_AZAMI, uzunluk: k.uzunluk ?? 0, neden, parca: { kunye: atifListeMetni(kunyeGirdisi(k)), ementa: k.parca } };
    });
    setKararlar(liste);
    setDurum("karar");
    if (liste.length === 0) setIleti("Bu ifadeye uyan karar bulunamadı. İfadeyi değiştirip yeniden deneyin.");
    else if (genisletildi) setIleti(`Sorgu genişletildi: ${genis}`);
  }

  async function sonuclandir(istem: Istem, ek: readonly string[], bu: number, not = "") {
    const taban=b.taslak().paragraflar;
    oneriTabani.current=taban;
    const y = await sor(istem, bu);
    if (!y) {
      if (bu === sira.current) setDurum(kararlar.length ? "karar" : "bos");
      return;
    }
    setModel(y.model);
    const c = yanitiCoz(y.metin, is === "guclendir" ? hedefMetin() : undefined);
    const okunan = c.surumler;
    if (okunan.length === 0 && c.yetersiz) {
      setSurumler([]);
      setYetersiz(c.yetersiz);
      setDurum("hazir");
      return;
    }
    const t = b.taslak();
    const hedef = paragrafId ? t.paragraflar.find((p) => p.id === paragrafId) : undefined;
    const suzulen = surumleriSuz(okunan, kaynaklar(ek));
    // a version that would take the draft out of its şablon is never shown
    const sablonsuz = suzulen.kalan.filter((s) => !(hedef && is !== "cevap" && sablonaAykiri(t.kalip, t.paragraflar, hedef.id, secili || hedef.metin, s)));
    const sablonRed = suzulen.kalan.length - sablonsuz.length;
    setSurumler(sablonsuz.map((metin) => ({ metin, uygulandi: false })));
    setDurum("hazir");
    if (sablonsuz.length === 0) {
      setHata(
        okunan.length === 0
          ? "Model uygun bir yanıt vermedi. Yeniden deneyin."
          : suzulen.reddedilen.length && !sablonRed
            ? "Model taslakta ve kaynaklarda olmayan bilgi ekledi (uydurma olabilir); hiçbiri gösterilmedi."
            : "Önerilerin hiçbiri şablonun sabit metnine uymadı; hiçbiri gösterilmedi.",
      );
    } else if (suzulen.reddedilen.length || sablonRed) setIleti([not, `${suzulen.reddedilen.length + sablonRed} öneri kaynakta olmayan bilgi ya da şablondan sapma nedeniyle gösterilmedi.`].filter(Boolean).join(" "));
  }

  /** The full text of one decision through the plug's "Kararı aç" call; null when it fails, is empty or takes too long. */
  async function tamMetin(kimlik: string): Promise<string | null> {
    const p = b.plug;
    if (!p) return null;
    let zaman: ReturnType<typeof setTimeout> | undefined;
    try {
      const r = await Promise.race([p.karar(kimlik), new Promise<null>((coz) => { zaman = setTimeout(() => coz(null), KARAR_OKU_SN * 1000); })]);
      return r && r.ok && r.deger.metin.trim() ? r.deger.metin : null;
    } catch {
      return null;
    } finally {
      clearTimeout(zaman);
    }
  }

  async function guclendir() {
    const bu = (sira.current += 1);
    setHata("");
    setIleti("");
    setYetersiz(null);
    const secilenler = kararlar.filter((k) => k.secili).slice(0, KARAR_OKU_AZAMI);
    if (secilenler.length === 0) return;
    const hedef = hedefMetin();
    // the passages come from the FULL text of each decision: read two at a time, a failed one is dropped with a note
    setDurum("okuyor");
    const metinler: (string | null)[] = [];
    for (let i = 0; i < secilenler.length; i += 2) {
      metinler.push(...(await Promise.all(secilenler.slice(i, i + 2).map((k) => tamMetin(k.kimlik)))));
      if (bu !== sira.current) return;
    }
    const sinir = pasajSiniri(metinler.filter(Boolean).length);
    const okunan: { k: Karar; pasaj: PasajSonucu }[] = [];
    const dusen: string[] = [];
    secilenler.forEach((k, i) => {
      const m = metinler[i];
      if (m) okunan.push({ k, pasaj: ilgiliParca(m, ifade, hedef, sinir) });
      else dusen.push(k.parca.kunye);
    });
    setKararlar((l) => l.map((x) => ({ ...x, pasaj: okunan.find((o) => o.k.kimlik === x.kimlik)?.pasaj ?? x.pasaj })));
    const not = dusen.length ? `${dusen.length} kararın metni okunamadı, çıkarıldı: ${dusen.join("; ")}.` : "";
    if (okunan.length === 0) {
      setDurum("karar");
      setIleti(not || "Kararların metni okunamadı.");
      return;
    }
    if (not) setIleti(not);
    const t = b.taslak();
    const istem = guclendirIstemi({ secili: hedef, kararlar: okunan.map(({ k, pasaj }) => ({ ...k.parca, pasaj: pasaj.metin })), sablonlu: Boolean(t.kalip) });
    await sonuclandir(istem, [...okunan.map(({ k }) => k.parca.kunye), hedef], bu, not);
  }

  async function cevapla() {
    const bu = (sira.current += 1);
    setHata("");
    setIleti("");
    setYetersiz(null);
    const t = b.taslak();
    if (!karsi.trim()) return;
    const istem = cevapIstemi({ karsi: karsi.trim(), taslak: t.paragraflar.map((p) => p.metin).join("\n\n"), sablonlu: Boolean(t.kalip) });
    await sonuclandir(istem, [], bu);
  }

  async function gozdenGecir() {
    const bu = (sira.current += 1);
    setHata("");
    setIleti("");
    const t = b.taslak();
    const y = await sor(gozdenGecirIstemi({ taslak: t.paragraflar.map((p) => p.metin), tur: t.sablon }), bu);
    if (!y) {
      if (bu === sira.current) setDurum("bos");
      return;
    }
    setModel(y.model);
    const g = gozlemleriOku(y.metin, t.paragraflar.map((p) => p.id));
    setGozlemler(g);
    setDurum("hazir");
    if (g.length === 0) setIleti(y.metin.trim() ? "Model bir gözlem listesi veremedi. Yeniden deneyin." : "Gözlem yok.");
  }

  function uygula(i: number) {
    const s = surumler[i];
    if (!s || is === null || is === "gozden") return;
    if (oneriTabani.current!==b.taslak().paragraflar) { setHata("Belge değişti. Güncel metin için yeni öneri isteyin.");return; }
    const tur = is === "cevap" ? "ekle" : "degistir";
    const tamam = b.uygula({ tur, yeni: s.metin, secili: is === "guclendir" ? secili : "", paragrafId, ne: is === "cevap" ? "Agent: karşı tarafa cevap eklendi" : "Agent: iddia güçlendirildi" });
    if (!tamam) {
      setHata("Seçim değişti; metni yeniden seçip tekrar deneyin.");
      return;
    }
    setSurumler((l) => l.map((x, n) => ({ ...x, uygulandi: n === i })));
    uygulananTaban.current=b.taslak().paragraflar;
    setSonUygulanan(i);
  }

  const gonderilecek = kararlar.filter((k) => k.secili).slice(0, KARAR_OKU_AZAMI);
  const sinirKarar = pasajSiniri(gonderilecek.length);
  const yaklasik = Math.round(gonderilecek.reduce((n, k) => n + (k.pasaj ? k.pasaj.metin.length : k.uzunluk > 0 ? Math.min(sinirKarar, k.uzunluk) : sinirKarar), 0) / 100) * 100;
  const veriNotu =
    is === "guclendir"
      ? durum === "karar" || durum === "okuyor" || durum === "soruyor" || durum === "hazir"
        ? `Seçili metin ve ${gonderilecek.length} kararın ilgili kısımları gönderilir (yaklaşık ${yaklasik} karakter).`
        : "Önce kararlar aranır; modele hiçbir şey gönderilmez. Bir karara tıklayarak onu çıkarabilirsiniz."
      : is === "cevap"
        ? "Karşı tarafın paragrafı ve taslağın metni gönderilir."
        : is === "gozden"
          ? "Taslağın tamamı gönderilir."
          : "";
  const mesgul = durum === "araniyor" || durum === "okuyor" || durum === "soruyor";
  const bekliyor = durum === "soruyor";
  useEffect(() => {
    if (!bekliyor) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [bekliyor]);

  return (
    <div className="bw-agent bw-sen" aria-label="Agent işleri">
      <div className="seg bw-sen-sec" role="group" aria-label="Agent işi">
        {ISLER.filter((x) => x.id !== "cevap" || CEVAP_ACIK).map((x) => (
          <button key={x.id} type="button" aria-pressed={is === x.id} disabled={mesgul} onMouseDown={(e) => e.preventDefault()} onClick={() => sifirla(is === x.id ? null : x.id)}>{x.ad}</button>
        ))}
      </div>
      {is === "guclendir" ? (
        <div className="bw-sen-g">
          <p className="small faint">{secili ? `Seçili: “${kisalt(secili, 140)}”` : paragrafId ? `Seçim yok; imlecin olduğu paragraf: “${kisalt(hedefMetin(), 100)}”` : "Seçim ya da imleç yok; ifadeyi yazıp kararları arayabilirsiniz. Cümleyi güçlendirmek için kağıtta bir paragrafa tıklayın."}</p>
          <label className="small faint" htmlFor="bw-sen-ifade">Aranacak ifade</label>
          <input
            id="bw-sen-ifade"
            ref={ifadeKutusu}
            className="input"
            placeholder="Aranacak ifadeyi yazın"
            value={ifade}
            disabled={mesgul}
            onChange={(e) => setIfade(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && ifade.trim() && !mesgul) void kararlariBul(); }}
          />
          {cipler.length || daire ? (
            <div className="bw-gecmis" role="group" aria-label="Önerilen parçalar">
              {cipler.map((t) => (
                <button key={t} type="button" className="chip bw-gecmis-d" aria-label={`${t} çıkar`} disabled={mesgul} onClick={() => cipiCikar(t)}>{t} ✕</button>
              ))}
              {daire ? <button type="button" className="chip bw-gecmis-d" aria-label={`${daire} süzgecini kaldır`} disabled={mesgul} onClick={() => setDaire(null)}>{`${daire} ✕`}</button> : null}
            </div>
          ) : null}
          {!ifade.trim() && durum === "bos" ? <p className="small faint">Aranacak ifade bulunamadı; yazın.</p> : null}
          <div className="btn-row">
            <select className="select sm" aria-label="Kaynak" value={kaynakSecimi} disabled={mesgul} onChange={(e) => setKaynakSecimi(e.target.value)}>
              {KAYNAK_SECENEK.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
            </select>
            <button type="button" className="btn ghost sm" disabled={mesgul} onMouseDown={(e) => e.preventDefault()} onClick={() => oner(b.secilen().trim() || secili, b.odakParagraf() ?? paragrafId)}>Yeniden öner</button>
            <button type="button" className="btn sm" disabled={mesgul || !ifade.trim()} onClick={() => void kararlariBul()}>{durum === "araniyor" ? "Aranıyor…" : "Ara"}</button>
          </div>
          {kararlar.length ? (
            <div className="bw-gecmis" role="group" aria-label="Kullanılacak kararlar" ref={kararGrubu}>
              {kararlar.map((k) => (
                <button key={k.kimlik} type="button" className="chip bw-gecmis-d" aria-pressed={k.secili} disabled={mesgul} onClick={() => setKararlar((l) => l.map((x) => (x.kimlik === k.kimlik ? { ...x, secili: !x.secili } : x)))}>
                  {k.secili ? "" : "✕ "}{k.parca.kunye}
                  {k.neden ? <span className="bw-sen-neden small faint">{k.neden}</span> : null}
                </button>
              ))}
            </div>
          ) : null}
          {kararlar.some((k) => k.pasaj) ? (
            <div className="bw-sen-pasajlar">
              {kararlar.filter((k) => k.pasaj).map((k) => (
                <details key={k.kimlik} className="bw-sen-pasaj">
                  <summary className="small faint">{`Kullanılan kısım · ${k.parca.kunye}`}</summary>
                  {k.pasaj && k.pasaj.guven === "dusuk" ? <p className="small faint">Bu karar iddiayla zayıf eşleşti; en yakın kısım gösteriliyor.</p> : null}
                  <p className="small">{k.pasaj?.metin}</p>
                </details>
              ))}
            </div>
          ) : null}
          {durum === "karar" && kararlar.length ? (
            <div className="btn-row">
              <button type="button" className="btn sm" disabled={!kararlar.some((k) => k.secili) || !hedefMetin().trim()} onClick={() => void guclendir()}>Güçlendirilmiş sürümleri iste</button>
            </div>
          ) : null}
        </div>
      ) : null}
      {is === "cevap" ? (
        <div className="bw-sen-g">
          <label className="small faint" htmlFor="bw-sen-karsi">Karşı tarafın paragrafı</label>
          <textarea id="bw-sen-karsi" className="textarea" rows={3} placeholder="Kağıtta seçin ya da buraya yapıştırın" value={karsi} disabled={mesgul} onChange={(e) => setKarsi(e.target.value)} />
          <div className="btn-row">
            <button type="button" className="btn sm" disabled={mesgul || !karsi.trim()} onClick={() => void cevapla()}>Cevap paragrafı yaz</button>
          </div>
        </div>
      ) : null}
      {is === "gozden" ? (
        <div className="btn-row">
          <button type="button" className="btn sm" disabled={mesgul} onClick={() => void gozdenGecir()}>{durum === "soruyor" ? "Gözden geçiriliyor…" : "Gözden geçir"}</button>
        </div>
      ) : null}
      {is ? <p className="small faint bw-sen-not">{veriNotu}</p> : null}
      {durum === "okuyor" ? (
        <div className="btn-row">
          <span role="status" className="small faint">Kararların tam metni okunuyor…</span>
          <button type="button" className="btn ghost sm" onClick={() => { sira.current += 1; setDurum("karar"); }}>Durdur</button>
        </div>
      ) : null}
      {mesgul && durum === "soruyor" ? (
        <div className="btn-row">
          <span role="status" className="small faint">{`Model düşünüyor… ${gecen} sn`}</span>
          <button type="button" className="btn ghost sm" onClick={() => durdurucu.current?.abort()}>Durdur</button>
        </div>
      ) : null}
      {mesgul && durum === "soruyor" && gecen >= YAVAS_SN ? <p className="small faint" role="status">Yavaş model; Durdur ile vazgeçebilirsiniz.</p> : null}
      {yetersiz !== null && is === "guclendir" ? (
        <div className="bw-sen-not-kutu">
          <p className="small faint" role="status">{`Bu kararlar iddiayı desteklemiyor: ${ekEtiketleriniAc(yetersiz, kararlar.filter((k) => k.secili && k.pasaj).map((k) => k.parca.kunye))}`}</p>
          <div className="btn-row">
            <button type="button" className="btn sm" onClick={() => { setYetersiz(null); setSurumler([]); setDurum("karar"); setTimeout(() => { ifadeKutusu.current?.focus(); ifadeKutusu.current?.select(); }, 0); }}>Başka karar ara</button>
            <button type="button" className="btn ghost sm" onClick={() => { setYetersiz(null); setSurumler([]); setDurum("karar"); setTimeout(() => kararGrubu.current?.querySelector("button")?.focus(), 0); }}>Kararları değiştir</button>
          </div>
        </div>
      ) : null}
      {yetersiz !== null && is === "cevap" ? <p className="small faint" role="status">{`Model bu paragrafa cevap üretemedi: ${yetersiz}`}</p> : null}
      {ileti ? <p className="small faint" role="status">{ileti}</p> : null}
      {hata ? <p className="err small" role="alert">{hata}</p> : null}
      {is !== "gozden" && surumler.length ? (
        <div className="bw-sen-l">
          {surumler.map((s, i) => (
            <div key={i} className="diff">
              <div className="diff-h"><span>{`Öneri ${i + 1}${model ? ` · ${model}` : ""}`}</span></div>
              {is === "guclendir" && <div className="diff-old">{secili || oneriTabani.current?.find(p=>p.id===paragrafId)?.metin}</div>}
              <div className="diff-new">{s.metin}</div>
              <div className="btn-row">
                {s.uygulandi && sonUygulanan === i ? (
                  <>
                    <span className="small faint" role="status">Uygulandı</span>
                    <button type="button" className="btn ghost sm" onClick={() => { if (uygulananTaban.current!==b.taslak().paragraflar) {setHata("Belgede sonraki düzenlemeler var. Sürümlerden inceleyin.");return;} b.geriAl(); setSurumler((l) => l.map((x) => ({ ...x, uygulandi: false }))); setSonUygulanan(null); }}>Geri al</button>
                  </>
                ) : (
                  <button type="button" className="btn sm" disabled={sonUygulanan !== null} onClick={() => uygula(i)}>Uygula</button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {is === "gozden" && gozlemler.length ? (
        <ul className="lk lk-l bw-kontrol" aria-label="Gözlemler">
          {GOZLEM_SIRA.flatMap((tur) => gozlemler.filter((g) => g.tur === tur)).map((g, i) => (
            <li key={i} className="bw-sen-satir">
              <span className={`bw-sen-etiket bw-sen-${g.tur}`}>{GOZLEM_AD[g.tur]}</span>
              <span className="bw-sen-metin">{g.metin}</span>
              {g.paragrafId ? <button type="button" className="btn ghost sm" aria-label={`Git: ${g.metin}`} onClick={() => b.git(g.paragrafId as string)}>Git</button> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
