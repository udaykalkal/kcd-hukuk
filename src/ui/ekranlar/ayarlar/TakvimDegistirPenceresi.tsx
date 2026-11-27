import { useEffect, useRef, useState } from "react";
import { baglamaPlani, duzenlenebilirSatirlar, type BaglamaPlani, type BaglamaSatiri, type BaglamaSecimi } from "../../../alan/takvim/sorguBaglama";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import type { OnizlemeKaydi, TakvimBaglamaDurumu, TakvimOnizlemesi, TakvimUygulama } from "../../../oturum/takvimBagla";
import { Anahtar, Pencere, tarihMetni } from "../../ds";
import { useOturum } from "../../kancalar";

const ROL = { durusma: "Duruşma", gorev: "Görev" } as const;
const NEDEN = { kimlik: "kaydın girişi", esas: "aynı gün, aynı esas no", taraf: "aynı gün, taraf adı", saat: "aynı gün ve saat" } as const;

const satirAdi = (s: BaglamaSatiri): string => `${s.buro} · ${ROL[s.rol]}`;

/** Google's name of a calendar; without one, where it is bound (never the long id alone). */
function takvimAdi(id: string, adlar: Readonly<Record<string, string>>, satirlar: readonly BaglamaSatiri[]): string {
  if (!id) return "Takvim yok";
  if (adlar[id]) return adlar[id] as string;
  const s = satirlar.find((x) => x.takvim === id);
  return s ? `Adı okunamadı (${satirAdi(s)} için bağlı takvim)` : "Adı okunamayan takvim";
}

type Adim =
  | { tur: "okunuyor" }
  | { tur: "okunamadi"; metin: string }
  | { tur: "secim" }
  | { tur: "onizleme" | "onay"; onizleme: TakvimOnizlemesi }
  | { tur: "uygulaniyor" }
  | { tur: "bitti"; sonuc: TakvimUygulama };

/**
 * "Takvimleri değiştir" (yönetici): choose the calendar of each büro's row, look at every upcoming record that has no
 * entry there, confirm. Nothing is written before the confirmation.
 */
export function TakvimDegistirPenceresi({ onKapat }: { onKapat: () => void }) {
  const o = useOturum();
  const { islem } = o;
  const [durum, setDurum] = useState<TakvimBaglamaDurumu | null>(null);
  const [secim, setSecim] = useState<BaglamaSecimi[]>([]);
  const [adim, setAdim] = useState<Adim>({ tur: "okunuyor" });
  const [ekle, setEkle] = useState<ReadonlySet<string>>(new Set());
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const basildi = useRef(false);

  async function oku() {
    setAdim({ tur: "okunuyor" });
    const y = await islem.takvimBaglamalari();
    if (!y.ok) return setAdim({ tur: "okunamadi", metin: hataMetni(y.kod, y.p) });
    setDurum(y.deger);
    setSecim(duzenlenebilirSatirlar(y.deger.satirlar, y.deger.burolar).map((s) => ({ satir: s.satir, takvim: s.takvim, yazma: s.yazma })));
    setAdim({ tur: "secim" });
  }
  useEffect(() => {
    void oku();
    // read once when the window opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onizle() {
    setMesgul(true);
    setHata("");
    const y = await islem.takvimOnizle(secim);
    setMesgul(false);
    if (!y.ok) return setHata(`Önizleme yapılamadı: ${hataMetni(y.kod, y.p)} Takvimler okunmadan değişiklik yapılamaz.`);
    // a date already in the calendar starts unticked, one that was not found starts ticked
    setEkle(new Set(y.deger.kayitlar.filter((k) => !k.bulunan).map((k) => k.anahtar)));
    setAdim({ tur: "onizleme", onizleme: y.deger });
  }

  async function uygula(onizleme: TakvimOnizlemesi) {
    // one press is one switch, also when the second press comes before the screen has changed
    if (basildi.current) return;
    basildi.current = true;
    setMesgul(true);
    setAdim({ tur: "uygulaniyor" });
    const sonuc = await islem.takvimBaglamaUygula(onizleme, [...ekle]);
    basildi.current = false;
    setMesgul(false);
    setAdim({ tur: "bitti", sonuc });
  }

  const plan = durum ? baglamaPlani(durum.satirlar, secim, durum.burolar) : null;

  /** A calendar is written or only read as a whole, so rows sharing it switch together. */
  function degis(satir: number, y: Partial<BaglamaSecimi>) {
    setHata("");
    setSecim((eski) => {
      const once = eski.find((x) => x.satir === satir);
      if (!once) return eski;
      const takvim = y.takvim ?? once.takvim;
      const es = eski.find((x) => x.satir !== satir && x.takvim === takvim);
      const yazma = takvim !== "" && (y.yazma ?? es?.yazma ?? once.yazma);
      return eski.map((x) => (x.satir === satir ? { satir, takvim, yazma } : takvim !== "" && x.takvim === takvim ? { ...x, yazma } : x));
    });
  }

  const alt = (() => {
    const vazgec = <button type="button" className="btn ghost" disabled={mesgul} onClick={onKapat}>{adim.tur === "bitti" ? "Kapat" : "Vazgeç"}</button>;
    if (adim.tur === "secim") return <>{vazgec}<button type="button" className="btn primary" disabled={mesgul || !plan?.ok} onClick={() => void onizle()}>Önizle</button></>;
    if (adim.tur === "onizleme") return <>{vazgec}<button type="button" className="btn" onClick={() => setAdim({ tur: "secim" })}>Geri</button><button type="button" className="btn primary" onClick={() => setAdim({ tur: "onay", onizleme: adim.onizleme })}>Devam</button></>;
    if (adim.tur === "onay") return <>{vazgec}<button type="button" className="btn" onClick={() => setAdim({ tur: "onizleme", onizleme: adim.onizleme })}>Geri</button><button type="button" className="btn primary" disabled={mesgul} onClick={() => void uygula(adim.onizleme)}>Onayla ve uygula</button></>;
    if (adim.tur === "bitti" && adim.sonuc.durum === "durdu") return <>{vazgec}<button type="button" className="btn primary" onClick={() => void oku()}>Baştan aç</button></>;
    if (adim.tur === "uygulaniyor") return undefined;
    return vazgec;
  })();

  return (
    <Pencere baslik="Takvimleri değiştir" boyut="L" disKapatir={false} onKapat={() => { if (!mesgul) onKapat(); }} {...(alt ? { alt } : {})}>
      <div className="pencere-form tkd">
        {adim.tur === "okunuyor" ? <p role="status" className="small">Takvimler okunuyor…</p> : null}
        {adim.tur === "okunamadi" ? <p role="alert" className="small bad">{adim.metin}</p> : null}
        {adim.tur === "secim" && durum ? <Secim durum={durum} secim={secim} degis={degis} plan={plan?.ok ? plan.plan : null} mesgul={mesgul} /> : null}
        {adim.tur === "secim" && mesgul ? <p role="status" className="small">Kayıtlar ve takvimler okunuyor…</p> : null}
        {adim.tur === "onizleme" ? <Onizleme onizleme={adim.onizleme} ekle={ekle} setEkle={setEkle} /> : null}
        {adim.tur === "onay" ? <Onay onizleme={adim.onizleme} ekle={ekle} burolar={durum?.burolar ?? []} /> : null}
        {adim.tur === "uygulaniyor" ? <p role="status">Uygulanıyor… Pencereyi ve sayfayı kapatmayın.</p> : null}
        {adim.tur === "bitti" ? <Bitti sonuc={adim.sonuc} /> : null}
        {hata ? <p role="alert" className="small bad">{hata}</p> : null}
      </div>
    </Pencere>
  );
}

function Notlar({ plan, once, adlar }: { plan: BaglamaPlani; once: readonly BaglamaSatiri[]; adlar: Readonly<Record<string, string>> }) {
  return (
    <>
      {plan.bosaltilan.map((s) => (
        <p key={s.satir} className="small tkd-not">“{takvimAdi(s.takvim, adlar, once)}” ayrıca {satirAdi(s)} için yalnız okunmak üzere bağlı. Seçildiği için o bağlantı kaldırılır.</p>
      ))}
      {plan.kaybolan.map((id) => (
        <p key={id} className="small tkd-not">“{takvimAdi(id, adlar, once)}” artık hiçbir yere bağlı olmayacak ve bu ekrandan yeniden seçilemeyecek. Takvim ve içindekiler silinmez.</p>
      ))}
    </>
  );
}

function Secim({ durum, secim, degis, plan, mesgul }: { durum: TakvimBaglamaDurumu; secim: readonly BaglamaSecimi[]; degis: (satir: number, y: Partial<BaglamaSecimi>) => void; plan: BaglamaPlani | null; mesgul: boolean }) {
  const takvimler = [...new Set(durum.satirlar.map((s) => s.takvim).filter(Boolean))];
  const satirlar = duzenlenebilirSatirlar(durum.satirlar, durum.burolar).sort((a, b) => durum.burolar.indexOf(a.buro) - durum.burolar.indexOf(b.buro) || a.rol.localeCompare(b.rol));
  return (
    <>
      <p className="small">Her büronun duruşma ve görev tarihleri seçilen takvime gider. Yalnız programa bağlı takvimler seçilebilir. Aynı takvimi kullanan seçimler birlikte açılıp kapanır. Onaylamadan hiçbir şey yazılmaz.</p>
      {satirlar.map((s) => {
        const y = secim.find((x) => x.satir === s.satir);
        if (!y) return null;
        return (
          <fieldset key={s.satir} className="tkd-satir" disabled={mesgul}>
            <legend>{satirAdi(s)}</legend>
            <select className="select" aria-label={`${satirAdi(s)} takvimi`} value={y.takvim} onChange={(e) => degis(s.satir, { takvim: e.target.value })}>
              <option value="">Takvim yok</option>
              {takvimler.map((id) => <option key={id} value={id}>{takvimAdi(id, durum.adlar, durum.satirlar)}</option>)}
            </select>
            <Anahtar etiket="Program buraya yazar" acik={y.yazma} devre={y.takvim === "" || mesgul} onDegis={(yazma) => degis(s.satir, { yazma })} />
          </fieldset>
        );
      })}
      {plan ? <Notlar plan={plan} once={durum.satirlar} adlar={durum.adlar} /> : <p role="alert" className="small bad">Aynı takvim bir yerde yazılır, başka yerde yalnız okunur görünüyor. İkisini aynı yapın.</p>}
    </>
  );
}

const gunSaat = (k: OnizlemeKaydi): string => `${tarihMetni(k.tarih)}${k.saat ? ` ${k.saat}` : " (tüm gün)"}`;

function Onizleme({ onizleme, ekle, setEkle }: { onizleme: TakvimOnizlemesi; ekle: ReadonlySet<string>; setEkle: (s: ReadonlySet<string>) => void }) {
  const var_ = onizleme.kayitlar.filter((k) => k.bulunan).length;
  const ad = (id: string) => takvimAdi(id, onizleme.adlar, onizleme.once);
  const degis = (anahtar: string, isaretli: boolean) => {
    const s = new Set(ekle);
    if (isaretli) s.add(anahtar);
    else s.delete(anahtar);
    setEkle(s);
  };
  return (
    <>
      {onizleme.kayitlar.length === 0 ? (
        <p>Takvime eklenmeyi bekleyen kayıt yok.</p>
      ) : (
        <>
          <p><b>{onizleme.kayitlar.length}</b> kaydın yeni takvimde programın açtığı bir girişi yok: <b>{var_}</b> tanesi takvimde zaten var görünüyor, <b>{onizleme.kayitlar.length - var_}</b> tanesi bulunamadı.</p>
          <p className="small">İşaretli kayıtlar takvime eklenir (<b>{ekle.size}</b>). İşaretsiz kayıtlar (<b>{onizleme.kayitlar.length - ekle.size}</b>) “takvime eklenmesin” diye işaretlenir; sonradan kaydın kendisinden “Takvime ekle” açılabilir. Eşleşmeler tahmindir; kayıtları tek tek gözden geçirin.</p>
        </>
      )}
      {onizleme.yazilmayan > 0 ? <p className="small muted">Programın yazmayacağı takvimlere ait {onizleme.yazilmayan} kayıt listede yok; onlara dokunulmaz.</p> : null}
      <ul className="tkd-liste" aria-label="Takvimde girişi olmayan kayıtlar">
        {onizleme.kayitlar.map((k) => (
          <li key={k.anahtar} className="tkd-kayit">
            <div className="tkd-bilgi">
              <div className="small"><b>{gunSaat(k)}</b> · {[k.dosyaNo, k.esas].filter(Boolean).join(" · ") || "dosyasız"}</div>
              <div className="tkd-baslik">{k.baslik}</div>
              <div className="small muted">Eklenirse: {ad(k.takvim)}</div>
              {k.bulunan ? (
                <div className="small tkd-var">Takvimde var: “{k.bulunan.baslik || "(başlıksız)"}”{k.bulunan.saat ? ` ${k.bulunan.saat}` : ""} · {ad(k.bulunan.takvim)} ({NEDEN[k.bulunan.neden]}){k.bulunan.baskaKayit ? " · Aynı giriş başka bir kayıtla da eşleşti, kontrol edin." : ""}</div>
              ) : <div className="small tkd-yok">Takvimde bulunamadı</div>}
            </div>
            <label className="tkd-ekle">
              <input type="checkbox" checked={ekle.has(k.anahtar)} onChange={(e) => degis(k.anahtar, e.target.checked)} aria-label={`Takvime ekle: ${gunSaat(k)} ${k.baslik}`} />
              <span>Takvime ekle</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}

function Onay({ onizleme, ekle, burolar }: { onizleme: TakvimOnizlemesi; ekle: ReadonlySet<string>; burolar: readonly string[] }) {
  const n = onizleme.kayitlar.filter((k) => ekle.has(k.anahtar)).length;
  const m = onizleme.kayitlar.length - n;
  return (
    <>
      <p><b>Onaylarsanız takvimler aşağıdaki gibi değişir; {n} kayıt takvime eklenir, {m} kayıt takvime eklenmez ve öyle işaretlenir.</b></p>
      <ul className="tkd-ozet">
        {duzenlenebilirSatirlar(onizleme.plan.satirlar, burolar).map((s) => (
          <li key={s.satir} className="small">{satirAdi(s)}: {takvimAdi(s.takvim, onizleme.adlar, onizleme.once)}{s.takvim ? (s.yazma ? " (program yazar)" : " (program yazmaz)") : ""}</li>
        ))}
      </ul>
      <Notlar plan={onizleme.plan} once={onizleme.once} adlar={onizleme.adlar} />
      <p className="small">Takvimlere elle girilmiş kayıtlar değiştirilmez ve silinmez. Programın daha önce kendisinin açtığı bir giriş, kaydı işaretsiz bırakılırsa eski takvimden kaldırılabilir. Sonradan eklenen kayıtlar, sonuç girerken açılan yeni duruşma günü de dahil, yeni takvime yazılır. İşaretsiz bıraktığınız bir kaydın yalnız günü değiştirilir ya da kaydı iptal edilirse program takvime dokunmaz: elle girilmiş kaydı takvimde siz taşıyın ya da kaldırın.</p>
    </>
  );
}

const nedenMetni = (n: Extract<TakvimUygulama, { durum: "durdu" }>["neden"]): string =>
  n === "degisti"
    ? "Önizlemeden sonra kayıtlar ya da takvimler değişti; yeniden önizleyin."
    : n === "bekleyen"
      ? "Bu cihazda yazılmayı bekleyen değişiklik var; önce onu tamamlayın."
      : n === "mesgul"
        ? "Bir değiştirme zaten sürüyor."
        : hataMetni(n as HataKodu);

function Bitti({ sonuc }: { sonuc: TakvimUygulama }) {
  if (sonuc.durum === "tamam") {
    return sonuc.takvim.durum === "bekliyor" ? (
      <p role="alert" className="bad">Takvimler değiştirildi ve {sonuc.birakilan} kayıt takvime eklenmeden bırakıldı; ancak {sonuc.takvim.sayi} kayıt takvime henüz yazılamadı: {hataMetni(sonuc.takvim.kod)} Takvim ekranının ⋯ menüsünden “Takvimi yeniden eşitle”yi seçin.</p>
    ) : (
      <p role="status">Takvimler değiştirildi ve takvim eşitlendi: {sonuc.eklenecek} kayıt takvime eklendi, {sonuc.birakilan} kayıt takvime eklenmeden bırakıldı.</p>
    );
  }
  const { asama, isaretlenen, toplam, baglandi } = sonuc;
  const yapilan =
    asama === "hazirlik"
      ? "Hiçbir şey yazılmadı."
      : asama === "isaretleme"
        ? `Takvimler değiştirilmedi. Bırakılacak ${toplam} kayıttan ${isaretlenen} tanesi “takvime eklenmesin” diye işaretlendi. Yeni takvimlere hiçbir şey eklenmedi.`
        : asama === "baglama"
          ? `${isaretlenen} kayıt “takvime eklenmesin” diye işaretlendi; takvim ayarının yazıldığı doğrulanamadı. Yeni takvimlere hiçbir şey eklenmedi.`
          : `${isaretlenen} kayıt işaretlendi${baglandi ? " ve takvim ayarı yazıldı" : ""}; sayfa yeni durumu okuyup doğrulayamadı. Takvime ekleme yapılmadı. Sayfayı yenileyip bu pencereyi yeniden açın.`;
  return (
    <>
      <p role="alert" className="bad">İşlem durdu: {nedenMetni(sonuc.neden)}</p>
      <p>{yapilan}</p>
    </>
  );
}
