import { useMemo, useState } from "react";
import { gunMetni } from "../../../cekirdek/tarih";
import { OFIS_ONAY_ANAHTARI, OFIS_ONAY_GECMIS_ANAHTARI, ONAY_GRUPLARI, eksikRakamlar, kisiAdi, ofisOnayOku, onayKalemleri, onaylandiMi, rakamVarMi, sayilar, suz, type OnayKalemi } from "../../../servis/ofisOnay";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import { Anahtar, Kapsul, ListeKarti, ListeSatiri, Pencere, PencereAlt } from "../../ds";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { YonetimSatiri } from "./YonetimSatiri";
import { kendiYazilir } from "../../../oturum/kayitSonucu";
import { OfisOnayToplu } from "./OfisOnayToplu";

const KALEMLER = onayKalemleri();

/**
 * Ayarlar › Ofis › Ofis onayları: the office's checklist. One row per calculator and per deadline-rule family, grouped as in
 * Hesapla. The yönetici approves ("Onayla", after a question) or takes an approval back ("Geri al"); everyone reads. The approvals
 * are one office-wide setting (`ofisOnay`) and every change leaves a line in `ofisOnayGecmis`. A row that needs an official figure
 * cannot be approved until that figure is in Resmî tablolar.
 */
export function OfisOnaylari() {
  const o = useOturum();
  const komut = useKomut();
  const yonetici = useYonetici();
  const [acik, setAcik] = useState(false);
  const [sorgu, setSorgu] = useState("");
  const [yalnizBekleyen, setYalnizBekleyen] = useState(false);
  const [sorulan, setSorulan] = useState<OnayKalemi | null>(null);
  const [toplu, setToplu] = useState<{ baslik: string; idler: string[] } | null>(null);
  const [sonuc, setSonuc] = useState("");
  const { harita, gecmis } = ofisOnayOku(o.magaza);
  const gorunum = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza) : null), [o.magaza]);
  const say = sayilar(KALEMLER, harita);
  const gorunen = suz(KALEMLER, harita, { sorgu, yalnizBekleyen });
  if (!o.magaza) return null;

  async function yaz(k: OnayKalemi, ne: "onay" | "geri"): Promise<void> {
    if (komut.calisiyor || !o.profil) return;
    const kim = o.profil.kisa;
    const zaman = new Date().toISOString();
    const yeni = ne === "onay" ? { [k.id]: { kim, zaman } } : {};
    const girdi = ne === "onay" ? { anahtar: OFIS_ONAY_ANAHTARI, deger: JSON.stringify(yeni) } : { anahtar: OFIS_ONAY_ANAHTARI, deger: "{}", cikar: [k.id] };
    const y = await komut.calistir("ayarYaz", girdi);
    if (kendiYazilir(y)) await komut.calistir("ayarYaz", { anahtar: OFIS_ONAY_GECMIS_ANAHTARI, deger: JSON.stringify([{ id: k.id, ne, kim, zaman }]) });
  }

  function butonlar(k: OnayKalemi) {
    const kayit = harita[k.id];
    const eksik = eksikRakamlar(k, (t) => rakamVarMi(gorunum, t));
    if (kayit) {
      return (
        <div className="btn-row">
          <span className="small muted">Onaylandı · {kisiAdi(o.magaza, kayit.kim)} · {gunMetni(kayit.zaman)}</span>
          {yonetici ? <button type="button" className="btn sm" disabled={komut.calisiyor} onClick={() => void yaz(k, "geri")}>Geri al</button> : null}
        </div>
      );
    }
    return (
      <div className="btn-row">
        <Kapsul ton="kum">Bekliyor</Kapsul>
        {eksik.length > 0 ? (
          <span className="small muted" role="status">Önce Resmî tablolar'a rakamı girin · <a href="#hukuk">Resmî tablolar'ı aç</a></span>
        ) : null}
        {yonetici ? <button type="button" className="btn sm primary" disabled={komut.calisiyor || eksik.length > 0} onClick={() => setSorulan(k)}>Onayla</button> : null}
      </div>
    );
  }

  return (
    <YonetimSatiri
      baslik="Ofis onayları"
      ipucu="Hesap makinelerinin ve süre kurallarının sonuçlarını ofis olarak onaylayın. Onaylanan hesapta “Ofis onayı bekliyor” işareti kalkar."
      durum={`${say.onayli} onaylandı · ${say.bekleyen} bekliyor`}
      acik={acik}
      onAc={() => setAcik(true)}
      ayar={{ ikon: "check", ton: "orange", alt: "Hesapların sonuçlarını ofis olarak onaylayın", rozet: say.bekleyen > 0 ? `${say.bekleyen} bekliyor` : "Hepsi onaylı", rozetTon: say.bekleyen > 0 ? "orange" : "green" }}
    >
      <Pencere baslik="Ofis onayları" altBaslik={`${say.onayli} onaylandı · ${say.bekleyen} bekliyor`} boyut="L" onKapat={() => setAcik(false)} alt={<PencereAlt onVazgec={() => setAcik(false)} vazgec="Kapat" />}>
        <div className="ayar-pencere">
          <div className="btn-row">
            <input className="input" type="search" aria-label="Hesap ara" placeholder="Hesap ara" value={sorgu} onChange={(e) => setSorgu(e.target.value)} />
            <Anahtar etiket="Yalnız bekleyenler" acik={yalnizBekleyen} onDegis={setYalnizBekleyen} />
            {yonetici && say.bekleyen > 0 ? <button type="button" className="btn primary" onClick={() => setToplu({ baslik: "Onaylanabilenlerin hepsi", idler: KALEMLER.filter((k) => !harita[k.id] || !onaylandiMi(harita, k.id)).map((k) => k.id) })}>Onaylanabilenlerin hepsini incele</button> : null}
          </div>
          {sonuc ? <p className="ok-ileti" role="status">{sonuc}</p> : null}
          {gorunen.length === 0 ? <p className="small muted" role="status">Bu aramayla eşleşen hesap yok.</p> : null}
          {ONAY_GRUPLARI.map((g) => {
            const l = gorunen.filter((k) => k.grup === g);
            if (l.length === 0) return null;
            return (
              <ListeKarti key={g} baslik={g} etiket={g} bilgi={yonetici && l.some((k) => !onaylandiMi(harita, k.id)) ? <button type="button" className="btn link" aria-label={`${g}: hepsini incele`} onClick={() => setToplu({ baslik: g, idler: KALEMLER.filter((k) => k.grup === g && !onaylandiMi(harita, k.id)).map((k) => k.id) })}>Hepsini incele</button> : undefined}>
                {l.map((k) => (
                  <ListeSatiri
                    key={k.id}
                    ton={onaylandiMi(harita, k.id) ? "yaprak" : "kum"}
                    baslik={k.ad}
                    alt={<>{k.ne ? <span>{k.ne}. </span> : null}<span>Kontrol: {k.kontrol}</span></>}
                    ek={butonlar(k)}
                  />
                ))}
              </ListeKarti>
            );
          })}
          {gecmis.length > 0 ? (
            <ListeKarti baslik="Son değişiklikler" etiket="Son değişiklikler">
              {gecmis.slice(0, 5).map((s, i) => (
                <ListeSatiri key={`${s.id}-${s.zaman}-${i}`} ton="tas" baslik={`${KALEMLER.find((k) => k.id === s.id)?.ad ?? s.id} · ${s.ne === "onay" ? "onaylandı" : "geri alındı"}`} alt={`${kisiAdi(o.magaza, s.kim)} · ${gunMetni(s.zaman)}${s.not ? ` · ${s.not}` : ""}`} />
              ))}
            </ListeKarti>
          ) : null}
        </div>
        {toplu ? <OfisOnayToplu baslik={toplu.baslik} idler={toplu.idler} onKapat={() => setToplu(null)} onBitti={(satir) => { setToplu(null); setSonuc(satir); }} /> : null}
        {sorulan ? (
          <Pencere
            baslik={sorulan.ad}
            boyut="S"
            onKapat={() => setSorulan(null)}
            alt={
              <div className="btn-row">
                <button type="button" className="btn ghost" onClick={() => setSorulan(null)}>Vazgeç</button>
                <button type="button" className="btn primary" disabled={komut.calisiyor} onClick={() => { const k = sorulan; setSorulan(null); void yaz(k, "onay"); }}>Evet, onayla</button>
              </div>
            }
          >
            <p>Bu hesabın sonuçlarını ofis olarak onaylıyor musunuz?</p>
          </Pencere>
        ) : null}
      </Pencere>
    </YonetimSatiri>
  );
}
