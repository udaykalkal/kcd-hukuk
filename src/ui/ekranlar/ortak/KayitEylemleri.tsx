import { Ikon } from "../../app/Ikon";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { dosyaBul, durusmaSatirlari } from "../../../alan/dosya/sorgular";
import { kayitDetayi } from "../../../alan/kayit/sorgular";
import { durusmaZamani } from "../../../alan/takvim/sorgular";
import { bugun, tarihOku } from "../../../cekirdek/tarih";
import { ayrintidenTakvim, takvimHucresiOku } from "../../../cekirdek/takvimHucresi";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { KaydetDugmesi, NedenSatiri, Pencere } from "../../ds";
import { useKomut, useOturum, useSorgu } from "../../kancalar";
import { satirEylemi } from "../dosya/akilliEylem";
import { GorevFormu, NotFormu, ToplantiFormu } from "../dosya/IsFormlari";
import { SureFormu } from "../dosya/SureFormlari";
import { DurusmaFormu, SonucFormu } from "../takvim/DurusmaFormlari";
import { EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "./AcilirMenu";
import { KayitKunyesi } from "./KayitKunyesi";
import { alindi } from "../../../oturum/kayitSonucu";
import { BeklemeIsareti } from "./BeklemeIsareti";
import { DosyayaBaglaFormu, SonucDuzeltFormu } from "../takvim/DuzeltmeFormlari";

export type EylemTuru = "gorev" | "toplanti" | "not" | "sure" | "durusma";

/** The words of each kind: the window titles and the sentence that asks before a removal. */
const SOZ: Record<EylemTuru, { duzenle: string; kaldir: string; soru: string; not: string }> = {
  gorev: { duzenle: "Görevi düzenle", kaldir: "Görevi kaldır", soru: "Bu görev kaldırılsın mı?", not: "Arşive taşınır; kayıt silinmez." },
  toplanti: { duzenle: "Toplantıyı düzenle", kaldir: "Toplantıyı kaldır", soru: "Bu toplantı kaldırılsın mı?", not: "Arşive taşınır; kayıt silinmez." },
  not: { duzenle: "Notu düzenle", kaldir: "Notu kaldır", soru: "Bu not kaldırılsın mı?", not: "Arşive taşınır; kayıt silinmez." },
  sure: { duzenle: "Süreyi düzenle", kaldir: "Süreyi kaldır", soru: "Bu süre kaldırılsın mı?", not: "İptal edildi diye işaretlenir; kayıt silinmez. Hemen \"Geri al\" ile döndürebilirsiniz." },
  durusma: { duzenle: "Duruşmayı düzenle", kaldir: "Duruşmayı iptal et", soru: "Bu duruşma iptal edilsin mi?", not: "Duruşma listeden çıkar ve arşive taşınır; silinmez. Yalnız takvimden çıkarmak istiyorsanız vazgeçip menüden “Yalnız takvimden çıkar”ı seçin." },
};

/** A reason is needed for a süre and a duruşma (three letters at least); for the rest it may stay empty. */
const NEDEN_ZORUNLU: ReadonlySet<EylemTuru> = new Set(["sure", "durusma"]);

/** How long a tick just pressed is seen (it draws in 220 ms) before the write is sent and the row moves. */
const TIK_SURESI = 350;

type Pen = "duzenle" | "kaldir" | "tasi" | "sonuc" | "yapildi" | "bagla" | "duzelt" | null;

/** A record the page may have shown as done in this visit: a tick that should stay on screen, struck through, until the page is left. */
export type EylemSonucu = "tamam" | "acik" | "kaldirildi";

/** Whole days from `a` to `b` (both `YYYY-AA-GG`); negative when `b` is earlier. */
const gunFarki = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

const kapaliMi = (d: string | undefined): boolean => /^(tamam|yapıld|iptal)/i.test((d ?? "").trim().toLocaleLowerCase("tr"));

/**
 * What can be done to one görev, toplantı, not, süre or duruşma from wherever it is shown: finish it (a tick, "Yapıldı"
 * or "Sonucu gir"), and under "⋯" correct it ("Düzenle", with the same form "Yeni" uses), move a hearing's day, or remove it.
 * Removing never destroys the record: it goes to the archive tab with who, when and why (a süre is marked cancelled).
 */
export function KayitEylemleri({ tur, kayitNo, baslik = "", dosya = "", durum = "", yapildi = false, simdi, onDegisti, akilliEylemiGizle = false, sade = false }: { /** The quiet row (Bugün, Takvim list): only the completion circle of a task or deadline and ⋯ stay on the row; the smart action, "Yapıldı" of a meeting, "Sonucu gir" and the calendar mark are lines of ⋯. Default false. */ sade?: boolean; /** True on a page whose header already offers the row's smart action (a file page): the row then shows no copy of it. Default false (Bugün, Takvim keep it). */ akilliEylemiGizle?: boolean; tur: EylemTuru; kayitNo: string; baslik?: string; dosya?: string; durum?: string; yapildi?: boolean; simdi?: Date | undefined; onDegisti?: (s: EylemSonucu) => void }) {
  const o = useOturum();
  const komut = useKomut();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const yazabilir = o.magaza !== null && o.profil !== null;
  const [pen, setPen] = useState<Pen>(null);
  const [neden, setNeden] = useState("");
  const [uyap, setUyap] = useState(false);
  const kapat = () => setPen(null);
  const gun = bugun(simdi ?? new Date());

  const emekli = okuma?.emekli;
  const gorev = tur === "gorev" || tur === "toplanti" ? kayitDetayi(okuma?.gorevler, "gorev", kayitNo, emekli) : undefined;
  const not = tur === "not" ? kayitDetayi(okuma?.notlar, "not", kayitNo, emekli) : undefined;
  const sure = tur === "sure" ? kayitDetayi(okuma?.sureler, "sure", kayitNo, emekli) : undefined;
  const hearing = tur === "durusma" ? durusmaSatirlari(okuma?.durusmalar, emekli).find((d) => d.kayit === kayitNo) : undefined;
  const tamam = yapildi || kapaliMi(durum || gorev?.durum || sure?.durum);
  const durusmaGunu = hearing ? (tarihOku(hearing.tarih ?? "").ok ? (tarihOku(hearing.tarih ?? "") as { deger: string }).deger : "") : "";
  const sonucluMu = hearing ? (hearing.sonuc ?? "") !== "" || (hearing.sonucTur ?? "") !== "" : false;
  // the hour counts too (U2): a hearing of today asks for its result only once its time has passed
  const gecti = durusmaGunu !== "" && durusmaZamani({ tarih: durusmaGunu, ...(hearing?.saat ? { saat: hearing.saat } : {}), sonuclu: false }, simdi ?? new Date()) === "sonuc_bekleniyor";
  const sonucIstenir = tur === "durusma" && gecti && !sonucluMu;
  const tasinamaz = gecti ? "Geçmiş duruşmanın günü değiştirilemez; sonucunu girin." : sonucluMu ? "Sonucu girilmiş duruşma taşınamaz." : "";
  const ad = baslik || kayitNo;
  const soz = SOZ[tur];
  const gerekli = NEDEN_ZORUNLU.has(tur);
  // the line under every window's title: which record it acts on
  const kunye = (
    <KayitKunyesi
      baslik={ad}
      dosya={tur === "sure" ? (sure?.dosyaNo ?? dosya) : tur === "not" ? (not?.kayit ?? dosya) : (gorev?.dosyaNo ?? dosya)}
      gun={tur === "durusma" ? durusmaGunu : tur === "gorev" || tur === "toplanti" ? gorev?.son : tur === "sure" ? sure?.son : undefined}
      saat={tur === "durusma" ? hearing?.saat : tur === "gorev" || tur === "toplanti" ? gorev?.saat : undefined}
    />
  );
  // the calendar choice of this record: its cell, and what the mark and the menu say
  const hamHucre = tur === "durusma" ? (hearing?.takvim ?? "") : tur === "sure" ? ayrintidenTakvim(sure?.ayrinti) : tur === "not" ? "" : ayrintidenTakvim(gorev?.ayrinti);
  const hucre = takvimHucresiOku(hamHucre);
  const takvimli = tur !== "not";
  const kirliAnahtar = `${tur === "durusma" ? "durusma" : tur === "sure" ? "sure" : "gorev"}:${kayitNo}`;
  const yazilamadi = o.takvim.durum === "bekliyor" && (o.takvim.kayitlar ?? []).includes(kirliAnahtar);
  const beklemede = hucre.durum === "ekle" || (hucre.durum === "bos" && tur === "durusma" && durusmaGunu >= gun);
  const takvimIsareti: "hata" | "var" | "bekliyor" | null = !takvimli ? null : yazilamadi ? "hata" : hucre.durum === "kimlik" ? "var" : beklemede ? "bekliyor" : null;
  const takvimde = takvimIsareti !== null;
  const gunYok = (tur === "gorev" || tur === "toplanti") && !gorev?.son;

  async function takvimSec(durum: "ekle" | "yok") {
    if (tur !== "not") await komut.calistir("takvimSecimiYaz", { tur, kayitNo, durum });
  }

  const nedenYeter = !gerekli || neden.trim().length >= 3;

  async function bitir(ad2: "gorevTamamla" | "gorevGeriAl", s: EylemSonucu) {
    const y = await komut.calistir(ad2, { gorev: kayitNo });
    if (alindi(y)) onDegisti?.(s);
  }

  // 2.33: finishing draws the tick at once and lets it be seen before the write moves the row; a second press is the same one
  const [ciziliyor, setCiziliyor] = useState(false);
  const cizimde = useRef(false);
  async function bitirCizerek() {
    if (cizimde.current) return;
    cizimde.current = true;
    setCiziliyor(true);
    try {
      await new Promise((r) => setTimeout(r, TIK_SURESI));
      await bitir("gorevTamamla", "tamam");
    } finally {
      cizimde.current = false;
      setCiziliyor(false);
    }
  }
  const isaretle = () => void (tamam ? bitir("gorevGeriAl", "acik") : bitirCizerek());

  async function sureYapildi(e: FormEvent) {
    e.preventDefault();
    const y = await komut.calistir("sureTamamla", { kayitNo, ...(uyap ? { uyap: true } : {}) });
    if (alindi(y)) {
      kapat();
      onDegisti?.("tamam");
    }
  }

  async function kaldir(e: FormEvent) {
    e.preventDefault();
    const n = neden.trim();
    const y =
      tur === "gorev" || tur === "toplanti" ? await komut.calistir("gorevSil", { gorev: kayitNo, neden: n || "Kaldırıldı" })
      : tur === "not" ? await komut.calistir("notKaldir", { not: kayitNo, ...(n ? { neden: n } : {}) })
      : tur === "sure" ? await komut.calistir("sureIptal", { kayitNo, neden: n })
      : await komut.calistir("durusmaIptal", { kayitNo, neden: n });
    if (alindi(y)) {
      kapat();
      setNeden("");
      onDegisti?.("kaldirildi");
    }
  }

  const ac = (p: Pen) => () => {
    setNeden("");
    setUyap(false);
    setPen(p);
  };

  let tamamla: ReactNode = null;
  if (tur === "gorev") {
    tamamla = (
      <input
        type="checkbox"
        className={`bg-onay ke-onay${ciziliyor ? " ke-ciziliyor" : ""}`}
        checked={tamam || ciziliyor}
        disabled={!yazabilir || (komut.calisiyor && !ciziliyor)}
        title={yazabilir ? undefined : YAZMA_YOK_NEDENI}
        aria-label={`${ad} tamamlandı`}
        onChange={isaretle}
      />
    );
  } else if (tur === "toplanti" && !sade) {
    tamamla = (
      <button type="button" className={`btn ghost sm ke-yap${tamam || ciziliyor ? " ke-bitti" : ""}`} disabled={!yazabilir || (komut.calisiyor && !ciziliyor)} aria-pressed={tamam || ciziliyor} title={yazabilir ? (tamam ? "Yapıldı; geri almak için tıklayın" : undefined) : YAZMA_YOK_NEDENI} aria-label={`${ad} yapıldı`} onClick={isaretle}>
        Yapıldı
      </button>
    );
  } else if (tur === "sure" && sade) {
    tamamla = (
      <input type="checkbox" className="bg-onay ke-onay" checked={tamam} disabled={!yazabilir || tamam} title={yazabilir ? undefined : YAZMA_YOK_NEDENI} aria-label={`${ad} yapıldı`} onChange={ac("yapildi")} />
    );
  } else if (tur === "sure") {
    tamamla = (
      <button type="button" className={`btn ghost sm ke-yap${tamam ? " ke-bitti" : ""}`} disabled={!yazabilir || tamam} title={yazabilir ? undefined : YAZMA_YOK_NEDENI} aria-label={`${ad} yapıldı`} onClick={ac("yapildi")}>
        Yapıldı
      </button>
    );
  } else if (sonucIstenir && !sade) {
    tamamla = (
      <button type="button" className="chip warn sm ke-sonuc" disabled={!yazabilir} title={yazabilir ? undefined : YAZMA_YOK_NEDENI} onClick={ac("sonuc")}>
        Sonucu gir
      </button>
    );
  }

  // the small primary action of the row (17-U-03): a deadline within seven days names its paper, a hearing within three days its preparation
  const satirDosyasi = tur === "sure" ? (sure?.dosyaNo ?? dosya) : dosya;
  const satirIsi = !akilliEylemiGizle && (tur === "sure" || tur === "durusma") ? satirEylemi({
    tur,
    dosyaTur: satirDosyasi ? dosyaBul(okuma, satirDosyasi)?.tur : undefined,
    kalanGun: tur === "sure" ? (sure && (sure.guvenli || sure.son) ? gunFarki(gun, sure.guvenli || sure.son || gun) : 9999) : durusmaGunu ? gunFarki(gun, durusmaGunu) : 9999,
    kapali: tamam,
    bekliyor: sonucIstenir,
    sonuclu: sonucluMu,
  }) : null;
  const isaretMetni = takvimIsareti === "var" ? "Takvimde" : takvimIsareti === "bekliyor" ? "Takvime yazılacak" : "Takvime yazılamadı · yeniden dene";
  return (
    <span className="ke-eylem">
      <BeklemeIsareti kayitNo={kayitNo} />
      {tamamla}
      {!sade && satirIsi?.tur === "hazirlik" && satirDosyasi ? (
        <a className="btn sm ke-akilli" href={`#dosyalar?k=${encodeURIComponent(satirDosyasi)}&s=hazirlik`}>{satirIsi.etiket}</a>
      ) : null}
      {sade ? null : takvimIsareti === "hata" ? (
        <button type="button" className="ke-takvim ke-takvim-hata" title={isaretMetni} aria-label={isaretMetni} onClick={() => void o.islem.takvimiOnar()}><Ikon ad="calendar" sm /></button>
      ) : takvimIsareti ? (
        <span className={`ke-takvim ke-takvim-${takvimIsareti}`} role="img" title={isaretMetni} aria-label={isaretMetni}><Ikon ad="calendar" sm /></span>
      ) : null}
      <AcilirMenu etiket="⋯" ad={`${ad} işlemleri`} baslik={yazabilir ? "Diğer işlemler" : YAZMA_YOK_NEDENI} sinif="btn ghost sm ke-menu" devre={!yazabilir}>
        {(menuKapat) => (
          <>
            {sade && satirIsi?.tur === "hazirlik" && satirDosyasi ? <MenuOgesi ikon={KAYIT_IKONU.durusma} href={`#dosyalar?k=${encodeURIComponent(satirDosyasi)}&s=hazirlik`} onClick={() => menuKapat()}>{satirIsi.etiket}</MenuOgesi> : null}
            {sade && sonucIstenir ? <MenuOgesi ikon={KAYIT_IKONU.durusma} devre={!yazabilir} onClick={() => { menuKapat(); ac("sonuc")(); }}>Sonucu gir</MenuOgesi> : null}
            {sade && tur === "toplanti" ? <MenuOgesi ikon={EYLEM_IKONU.duzenle} devre={!yazabilir || komut.calisiyor} onClick={() => { menuKapat(); void (tamam ? bitir("gorevGeriAl", "acik") : bitir("gorevTamamla", "tamam")); }}>{tamam ? "Yapıldı; geri al" : "Yapıldı"}</MenuOgesi> : null}
            <MenuOgesi ikon={EYLEM_IKONU.duzenle} onClick={() => { menuKapat(); ac("duzenle")(); }}>Düzenle</MenuOgesi>
            {tur === "durusma" && tasinamaz === "" ? (
              <MenuOgesi ikon={EYLEM_IKONU.tarihDegistir} onClick={() => { menuKapat(); ac("tasi")(); }}>Tarihi değiştir</MenuOgesi>
            ) : null}
            {takvimli && (takvimde || !gunYok) ? (
              <MenuOgesi ikon={KAYIT_IKONU.takvim} onClick={() => { menuKapat(); void takvimSec(takvimde ? "yok" : "ekle"); }}>{takvimde ? "Yalnız takvimden çıkar" : "Takvime ekle"}</MenuOgesi>
            ) : null}
            {tur === "durusma" && sonucluMu ? <MenuOgesi ikon={EYLEM_IKONU.duzenle} onClick={() => { menuKapat(); ac("duzelt")(); }}>Sonucu düzelt</MenuOgesi> : null}
            {tur === "durusma" ? <MenuOgesi ikon={EYLEM_IKONU.bagla} onClick={() => { menuKapat(); ac("bagla")(); }}>Dosyaya bağla</MenuOgesi> : null}
            {sade && takvimIsareti === "hata" ? <MenuOgesi ikon={KAYIT_IKONU.takvim} onClick={() => { menuKapat(); void o.islem.takvimiOnar(); }}>{isaretMetni}</MenuOgesi> : null}
            {tur === "sure" && /^(yapıldı|tamamland)/i.test((sure?.durum ?? "").trim().toLocaleLowerCase("tr")) ? <MenuOgesi ikon={EYLEM_IKONU.yenile} onClick={() => { menuKapat(); void komut.calistir("sureGeriAc", { kayitNo }); }}>Yeniden aç</MenuOgesi> : null}
            <MenuAyirac />
            <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli onClick={() => { menuKapat(); ac("kaldir")(); }}>{tur === "durusma" ? "Duruşmayı iptal et" : "Kaldır"}</MenuOgesi>
          </>
        )}
      </AcilirMenu>
      {createPortal(
        <>
      {pen === "duzenle" ? (
        <Pencere baslik={soz.duzenle} ikon={KAYIT_IKONU[tur]} onKapat={kapat} disKapatir={false}>
          {kunye}
          {tur === "gorev" ? <GorevFormu dosya={gorev?.dosyaNo ?? dosya} ilk={{ is: gorev?.gorev ?? "", son: gorev?.son ?? "", sorumlu: gorev?.sorumlu ?? "", saat: gorev?.saat ?? "", not: gorev?.not ?? "", takvim: hamHucre }} duzenle={kayitNo} onBitti={kapat} onKapat={kapat} /> : null}
          {tur === "toplanti" ? <ToplantiFormu dosya={gorev?.dosyaNo ?? dosya} ilk={{ baslik: gorev?.gorev ?? "", tarih: gorev?.son ?? "", saat: gorev?.saat ?? "", not: gorev?.not ?? "", takvim: hamHucre, sorumlu: gorev?.sorumlu ?? "" }} duzenle={kayitNo} onBitti={kapat} onKapat={kapat} /> : null}
          {tur === "not" ? <NotFormu dosya={dosya} muvekkil="" ilk={{ metin: not?.not ?? "" }} duzenle={kayitNo} onBitti={kapat} onKapat={kapat} /> : null}
          {tur === "sure" ? <SureFormu dosya={dosya} simdi={simdi ?? new Date()} ilk={{ baslik: sure?.tur ?? baslik, sonGun: sure?.son ?? "", guvenli: sure?.guvenli ?? "", takvim: hamHucre, sorumlu: sure?.sorumlu ?? "" }} duzenle={kayitNo} onBitti={kapat} onKapat={kapat} /> : null}
          {tur === "durusma" ? <DurusmaFormu dosya={dosya} ilk={{ tarih: "", saat: "", sekil: hearing?.sekil ?? "", yer: hearing?.mahkeme ?? "", not: hearing?.not ?? "", katilan: hearing?.katilan ?? "", takvim: hamHucre }} duzenle={{ kayitNo, mod: "alan" }} {...(tasinamaz === "" ? { onTarih: ac("tasi") } : {})} onBitti={kapat} onKapat={kapat} /> : null}
        </Pencere>
      ) : null}
      {pen === "tasi" ? (
        <Pencere baslik="Duruşmanın tarihini değiştir" ikon={EYLEM_IKONU.tarihDegistir} onKapat={kapat} disKapatir={false}>
          {kunye}
          <DurusmaFormu dosya={dosya} ilk={{ tarih: durusmaGunu, saat: hearing?.saat ?? "", sekil: "", yer: "", not: "" }} duzenle={{ kayitNo, mod: "tarih" }} onBitti={kapat} onKapat={kapat} />
        </Pencere>
      ) : null}
      {pen === "sonuc" ? (
        <Pencere baslik="Duruşma sonucu" ikon={KAYIT_IKONU.durusma} onKapat={kapat} disKapatir={false}>
          {kunye}
          <SonucFormu kayitNo={kayitNo} onKapat={kapat} />
        </Pencere>
      ) : null}
      {pen === "bagla" ? (
        <Pencere baslik="Dosyaya bağla" ikon={KAYIT_IKONU.durusma} onKapat={kapat} disKapatir={false}>
          {kunye}
          <DosyayaBaglaFormu kayitNo={kayitNo} simdiki={hearing?.dosya ?? ""} onKapat={kapat} />
        </Pencere>
      ) : null}
      {pen === "duzelt" ? (
        <Pencere baslik="Sonucu düzelt" ikon={KAYIT_IKONU.durusma} onKapat={kapat} disKapatir={false}>
          {kunye}
          <SonucDuzeltFormu kayitNo={kayitNo} ilk={{ sonuc: hearing?.sonuc ?? "", sonucTur: hearing?.sonucTur ?? "", lehe: hearing?.lehe ?? "" }} onKapat={kapat} />
        </Pencere>
      ) : null}
      {pen === "yapildi" ? (
        <Pencere baslik="Süre yapıldı" ikon={KAYIT_IKONU.sure} boyut="S" onKapat={kapat}>
          {kunye}
          <form onSubmit={(e) => void sureYapildi(e)} aria-label="Süre yapıldı">
            <label className="small"><input type="checkbox" checked={uyap} onChange={(e) => setUyap(e.target.checked)} /> UYAP'a verildi</label>
            <div className="btn-row">
              <KaydetDugmesi calisiyor={komut.calisiyor}>Yapıldı</KaydetDugmesi>
              <button type="button" className="btn ghost" onClick={kapat}>Vazgeç</button>
            </div>
          </form>
        </Pencere>
      ) : null}
      {pen === "kaldir" ? (
        <Pencere baslik={soz.kaldir} ikon={EYLEM_IKONU.arsivle} boyut="S" onKapat={kapat}>
          {kunye}
          <form onSubmit={(e) => void kaldir(e)} aria-label={soz.kaldir}>
            <p>{soz.soru} {soz.not}</p>
            <label className="small" htmlFor="ke-neden">{gerekli ? "Neden" : "Neden (isteğe bağlı)"}</label>
            <input id="ke-neden" className="input" value={neden} onChange={(e) => setNeden(e.target.value)} />
            <div className="btn-row">
              <button type="submit" className="btn danger dolu" disabled={komut.calisiyor || !nedenYeter} title={nedenYeter ? undefined : "Nedeni yazın (en az 3 harf)."}>{tur === "durusma" ? soz.kaldir : "Kaldır"}</button>
              <button type="button" className="btn ghost" onClick={kapat}>Vazgeç</button>
              {nedenYeter ? null : <NedenSatiri neden="Nedeni yazın (en az 3 harf)." />}
            </div>
          </form>
        </Pencere>
      ) : null}
        </>,
        document.body,
      )}
    </span>
  );
}
