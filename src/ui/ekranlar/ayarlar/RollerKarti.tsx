import { useMemo, useState, type DragEvent, type FormEvent } from "react";
import { ASISTAN_MODELLERI_AYARI, ROL_SAGLAYICILARI, roller as rolleriOku, rolGorunenAdi, sunulanRoller, type Rol, type RolAdayi, type RolSaglayici } from "../../../oturum/asistanModeller";
import type { ModelGrubu } from "../../../oturum/oturum";
import { alindi } from "../../../oturum/kayitSonucu";
import { AramaliSecim, BosAlan, Kapsul, ListeKarti, ListeSatiri, Pencere, PencereAlt, type SecimSecenegi } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { modelAdi } from "./ModelPenceresi";
import { adayAnahtari, adayEkle, adayKaldir, adayTasi, adayUcretiDegistir, ayarMetni, rolGecerli, rolKimligiUret, rolKoy, rolSil, rolUcreti } from "./rolDuzenle";

/** A provider id the relay knows; anything else is written as "diger" (the relay reads that one by the key's own address). */
export const rolSaglayicisi = (s: string): RolSaglayici => ((ROL_SAGLAYICILARI as readonly string[]).includes(s) ? (s as RolSaglayici) : "diger");

/** The models the office's keys list, as picker rows: the model's plain name, the provider under it. */
export function ofisModelleri(gruplar: readonly ModelGrubu[]): (SecimSecenegi & { aday: Pick<RolAdayi, "saglayici" | "model"> & { anahtar?: string } })[] {
  const goruldu = new Set<string>();
  const cikti: (SecimSecenegi & { aday: Pick<RolAdayi, "saglayici" | "model"> & { anahtar?: string } })[] = [];
  for (const g of gruplar.filter((x) => x.kapsam === "ofis")) {
    for (const m of g.modeller) {
      const saglayici = rolSaglayicisi(g.saglayici);
      // two keys of "another address" may list the same model name: the candidate then names its key
      const aday = { saglayici, model: m, ...(saglayici === "diger" && g.anahtar ? { anahtar: g.anahtar } : {}) };
      const k = adayAnahtari(aday);
      if (goruldu.has(k)) continue;
      goruldu.add(k);
      // the word "ücretsiz" only where the provider's own documentation says so (the relay sends `ucretsiz`); otherwise no claim about price
      cikti.push({ id: k, ad: modelAdi(undefined, m), ek: `${g.ad || g.saglayici}${g.ucretsiz?.includes(m) ? " · ücretsiz" : ""}`, aday });
    }
  }
  return cikti;
}

/** The office key (its reference) that lists a candidate's model, "" when none does: used to keep the old Hızlı / Ayrıntılı pair in step. */
export const anahtarBulucu = (gruplar: readonly ModelGrubu[]) => (a: RolAdayi): string => ((a.anahtar && gruplar.some((g) => g.anahtar === a.anahtar) ? a.anahtar : "") || (gruplar.find((g) => g.kapsam === "ofis" && rolSaglayicisi(g.saglayici) === a.saglayici && g.modeller.includes(a.model))?.anahtar ?? ""));

/** One role's window: its name and its models in the order they are tried. */
export function RolPenceresi({ rol, gruplar, onKaydet, onSil, onKapat, calisiyor }: { rol: Rol | null; gruplar: readonly ModelGrubu[]; onKaydet: (r: Omit<Rol, "id"> & { id?: string }) => void; onSil?: () => void; onKapat: () => void; calisiyor: boolean }) {
  const [ad, setAd] = useState(rol ? rolGorunenAdi(rol.ad) : "");
  const [adaylar, setAdaylar] = useState<RolAdayi[]>(rol?.adaylar ?? []);
  const [silsin, setSilsin] = useState(false);
  const [surukle, setSurukle] = useState<number | null>(null);
  const secenekler = useMemo(() => ofisModelleri(gruplar), [gruplar]);
  const sec = (id: string) => {
    const s = secenekler.find((x) => x.id === id);
    if (s) setAdaylar((a) => adayEkle(a, s.aday));
  };
  const birak = (e: DragEvent, hedef: number) => {
    e.preventDefault();
    if (surukle !== null) setAdaylar((a) => adayTasi(a, surukle, hedef));
    setSurukle(null);
  };
  const gonder = (e: FormEvent) => {
    e.preventDefault();
    if (rolGecerli({ ad, adaylar })) onKaydet({ ...(rol ? { id: rol.id } : {}), ad: ad.trim(), varsayilanEfor: rol?.varsayilanEfor ?? "ise_gore", adaylar });
  };
  return (
    <Pencere baslik={rol ? "Rolü düzenle" : "Rol ekle"} onKapat={onKapat} boyut="M" disKapatir={false} alt={<PencereAlt onVazgec={onKapat} eylem="Kaydet" form="rol-formu" devreDisi={!rolGecerli({ ad, adaylar })} calisiyor={calisiyor} />}>
      <form id="rol-formu" className="rol-form" aria-label={rol ? "Rolü düzenle" : "Rol ekle"} onSubmit={gonder}>
        <label className="small" htmlFor="rol-ad">Rolün adı</label>
        <input id="rol-ad" className="input" value={ad} maxLength={40} placeholder="ör. Dilekçe" onChange={(e) => setAd(e.target.value)} />
        <span className="small" id="rol-modeller-ad">Modeller · sırayla denenir</span>
        {adaylar.length === 0 ? <BosAlan metin="Henüz model yok." boyut="satir" /> : (
          <ol className="rol-adaylar" aria-labelledby="rol-modeller-ad">
            {adaylar.map((a, i) => (
              <li key={adayAnahtari(a)} draggable onDragStart={() => setSurukle(i)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => birak(e, i)} onDragEnd={() => setSurukle(null)} className={`rol-aday${surukle === i ? " tasiniyor" : ""}`}>
                <span className="rol-aday-ad"><strong>{modelAdi(undefined, a.model)}</strong><span className="small muted"> {a.saglayici}</span></span>
                <button type="button" className="btn ghost sm" aria-pressed={!a.ucretli} aria-label={`${modelAdi(undefined, a.model)}: ${a.ucretli ? "Ücretli, ücretsiz olarak işaretle" : "Ücretsiz, ücretli olarak işaretle"}`} onClick={() => setAdaylar(adayUcretiDegistir(adaylar, i))}>{a.ucretli ? "Ücretli" : "Ücretsiz"}</button>
                <button type="button" className="btn ghost sm" aria-label={`${modelAdi(undefined, a.model)} yukarı`} disabled={i === 0} onClick={() => setAdaylar(adayTasi(adaylar, i, i - 1))}>↑</button>
                <button type="button" className="btn ghost sm" aria-label={`${modelAdi(undefined, a.model)} aşağı`} disabled={i === adaylar.length - 1} onClick={() => setAdaylar(adayTasi(adaylar, i, i + 1))}>↓</button>
                <button type="button" className="btn ghost sm" aria-label={`${modelAdi(undefined, a.model)} çıkar`} onClick={() => setAdaylar(adayKaldir(adaylar, i))}>×</button>
              </li>
            ))}
          </ol>
        )}
        <AramaliSecim id="rol-model-ekle" etiket="Model ekle" yerTutucu="Model ekle: adını yazın" secenekler={secenekler} deger="" onDegis={sec} bosMetin="Ofis anahtarlarının listesinde bu ad yok" />
        <p className="small muted">Yeni eklenen model “Ücretli” başlar; ücretsiz olduğunu siz işaretlersiniz. Ofis kendi anahtarlarından başka model kullanılmaz.</p>
        {rol && onSil ? (
          silsin ? (
            <p className="small">Bu rol silinsin mi? Asistan’da bu adla seçim kalmaz. <button type="button" className="btn ghost sm danger" onClick={onSil}>Evet, rolü sil</button> <button type="button" className="btn ghost sm" onClick={() => setSilsin(false)}>Vazgeç</button></p>
          ) : (
            <button type="button" className="btn ghost sm danger rol-sil" onClick={() => setSilsin(true)}>Rolü sil</button>
          )
        ) : null}
      </form>
    </Pencere>
  );
}

/**
 * The office's roles: a name and the models tried in order. Avukatlar see only the names. A role is
 * never a paid model chosen by itself: each model is "Ücretli" until the administrator marks it free.
 */
export function RollerKarti({ gruplar }: { gruplar: readonly ModelGrubu[] }) {
  const o = useOturum();
  const komut = useKomut();
  const roller = useMemo(() => rolleriOku(o.magaza), [o.magaza]);
  const sunulan = sunulanRoller(o.magaza).map((r) => r.id);
  // the old pair's quick one is never asked beside the full one: it is not listed, and the stored setting keeps it
  const gorunen = roller.filter((r) => sunulan.includes(r.id));
  const durum = (r: Rol) => (r.id === sunulan[0] && rolGorunenAdi(r.ad) !== "Büro modeli" ? "Büro modeli · " : "");
  const [acik, setAcik] = useState<{ rol: Rol | null } | null>(null);
  const bul = useMemo(() => anahtarBulucu(gruplar), [gruplar]);
  const ofisVar = gruplar.some((g) => g.kapsam === "ofis" && g.anahtar !== "");
  async function yaz(yeni: Rol[]): Promise<boolean> {
    if (komut.calisiyor) return false;
    // a role converted from the old pair names its key; its provider is that key's, not "diger"
    const duzgun = yeni.map((r) => ({ ...r, adaylar: r.adaylar.map((a) => { const g = a.anahtar ? gruplar.find((x) => x.anahtar === a.anahtar) : undefined; return g ? { ...a, saglayici: rolSaglayicisi(g.saglayici) } : a; }) }));
    return alindi(await komut.calistir("ayarYaz", { anahtar: ASISTAN_MODELLERI_AYARI, deger: ayarMetni(duzgun, bul) }));
  }
  async function kaydet(r: Omit<Rol, "id"> & { id?: string }) {
    const tam: Rol = { ...r, id: r.id ?? rolKimligiUret(r.ad, roller) };
    if (await yaz(rolKoy(roller, tam))) setAcik(null);
  }
  if (!ofisVar && roller.length === 0) return null;
  return (
    <>
      <ListeKarti baslik="Roller" etiket="Roller" yalnizYonetici bilgi={ofisVar ? <button type="button" className="btn sm" onClick={() => setAcik({ rol: null })}>Rol ekle</button> : undefined}>
        {roller.length === 0 ? <BosAlan metin="Henüz rol yok." boyut="satir" /> : null}
        {gorunen.map((r) => (
          <ListeSatiri key={r.id} sinif="ay-model" ton="accent" baslik={rolGorunenAdi(r.ad)} alt={`${durum(r)}${r.adaylar.map((a) => modelAdi(undefined, a.model)).join(" → ")}`} sag={<Kapsul ton={rolUcreti(r) === "Ücretsiz" ? "tas" : "kiremit"}>{rolUcreti(r)}</Kapsul>} onClick={() => setAcik({ rol: r })} />
        ))}
      </ListeKarti>
      <p className="small muted ay-not">Asistan her soruyu derinlemesine düşünerek yanıtlar; hız ya da ayrıntı seçimi yoktur. Bir model çalışmazsa rolün listesindeki sıradaki denenir.</p>
      {acik ? <RolPenceresi rol={acik.rol} gruplar={gruplar} calisiyor={komut.calisiyor} onKaydet={(r) => void kaydet(r)} {...(acik.rol ? { onSil: () => void yaz(rolSil(roller, (acik.rol as Rol).id)).then((tamam) => { if (tamam) setAcik(null); }) } : {})} onKapat={() => setAcik(null)} /> : null}
    </>
  );
}
