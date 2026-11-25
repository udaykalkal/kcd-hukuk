import { useMemo, useState, useSyncExternalStore } from "react";
import { sorumluKisaYap } from "../../../alan/dosya/sorguListe";
import type { DosyaGrubu, DosyaTur } from "../../../alan/dosya/sorgular";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { belgeGorunumu, taslakSatirlari } from "../../../oturum/belgeVeri";
import { useYeni } from "../../app/yeniBaglam";
import { useOturum } from "../../kancalar";
import { BelgeSatirlari } from "../belge/BelgeSatirlari";
import { kayitsizMi, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";
import { ListeCubugu } from "../ortak/ListeCubugu";
import { SatirGorunum } from "./DosyaSatiri";
import { DriveListesi } from "./DriveListesi";
import { KAPALI_DURUM } from "./IsBlok";
import { GorevSatiri, NotSatiri, TakvimSatiri } from "./IsSatirlari";
import { KlasoruSimdiAc } from "./KlasoruSimdiAc";
import type { MuvekkilOzeti } from "./MuvekkilVeri";

const SEKME_AD: Record<DosyaTur, "Davalar" | "İcra" | "Soruşturma" | "Arabuluculuk"> = { dava: "Davalar", icra: "İcra", sorusturma: "Soruşturma", arabuluculuk: "Arabuluculuk" };

const BOS = (metin: string) => <p className="muv-bos">{metin}</p>;
const kucuk = (s: string): string => s.toLocaleLowerCase("tr");
const icerir = (metin: string, aranan: string): boolean => aranan === "" || kucuk(metin).includes(aranan);

/** A tab's list bar: the search box and the count, the same bar the main lists carry. */
function Cubuk({ ad, yerTutucu, sorgu, onSorgu, say }: { ad: string; yerTutucu: string; sorgu: string; onSorgu: (s: string) => void; say: string }) {
  return <ListeCubugu yerTutucu={yerTutucu} aramaAdi={`${ad}: ara`} sorgu={sorgu} onSorgu={onSorgu} say={say} />;
}

/** Dosyalar: this client's dosyalar in the Dosyalar list's own row, in three groups: Süren dosyalar, Kanun yolunda (İstinaf, Yargıtay) and Kapanan (Karara çıktı, Kapandı). */
export function DosyalarSekmesi({ ozet, ekip, simdi }: { ozet: MuvekkilOzeti; ekip: readonly { kisa: string; ad: string }[]; simdi: Date }) {
  const yeni = useYeni();
  const gun = zamanIso(simdi);
  const [sorgu, setSorgu] = useState("");
  const aranan = kucuk(sorgu.trim());
  const satirlar = useMemo(() => {
    const kisa = sorumluKisaYap(ozet.dosyalar.map((d) => d.satir), ekip);
    return ozet.dosyalar.map((d, i) => ({ ...d, satir: kisa[i] ?? d.satir }));
  }, [ozet.dosyalar, ekip]);
  const bulunan = satirlar.filter((d) => icerir(Object.values(d.satir).join(" "), aranan));
  const grup = (baslik: string, g: DosyaGrubu) => {
    const l = bulunan.filter((d) => d.grup === g);
    if (l.length === 0) return null;
    return (
      <section aria-label={baslik}>
        <h3 className="card-t muv-alt-baslik">{baslik}<span className="count">{l.length}</span></h3>
        <div className="dl2-satirlar">
          {l.map((d) => <SatirGorunum key={`${d.tur}-${d.satir.kayit ?? ""}`} r={d.satir} sekme={SEKME_AD[d.tur]} bugunIso={gun} />)}
        </div>
      </section>
    );
  };
  if (satirlar.length === 0) {
    return (
      <div className="muv-bos-kutu">
        <p>Bu müvekkilin dosyası yok.</p>
        <button type="button" className="btn sm" onClick={() => yeni.ac("Dosya")}>Yeni dosya</button>
      </div>
    );
  }
  return (
    <div>
      <Cubuk ad="Dosyalar" yerTutucu="Dosya, mahkeme, esas no ara" sorgu={sorgu} onSorgu={setSorgu} say={`${bulunan.length} dosya`} />
      {bulunan.length === 0 ? BOS("Aramaya uyan dosya yok.") : null}
      {grup("Süren dosyalar", "suren")}
      {grup("Kanun yolunda", "kanunYolu")}
      {grup("Kapanan", "kapanan")}
    </div>
  );
}

/** İş: görev, toplantı and not of the client and of its dosyalar; each row ticks, edits and removes as everywhere. */
export function IsSekmesi({ ozet, muvekkil, simdi }: { ozet: MuvekkilOzeti; muvekkil: string; simdi: Date }) {
  const yeni = useYeni();
  const gun = bugunIso(simdi);
  const [sorgu, setSorgu] = useState("");
  const aranan = kucuk(sorgu.trim());
  const bitti = (durum: string) => KAPALI_DURUM.test(durum.trim().toLocaleLowerCase("tr"));
  const gorevler = [...ozet.gorevler].filter((g) => icerir(`${g.gorev} ${g.dosyaNo} ${g.sorumlu}`, aranan)).sort((a, b) => Number(bitti(a.durum)) - Number(bitti(b.durum)));
  const notlar = ozet.notlar.filter((n) => icerir(`${n.metin} ${n.kim} ${n.bagli}`, aranan));
  return (
    <div>
      <Cubuk ad="İş" yerTutucu="Görev ya da not ara" sorgu={sorgu} onSorgu={setSorgu} say={`${gorevler.length} görev · ${notlar.length} not`} />
      <section aria-label="Görev ve toplantı">
        <div className="bel-head">
          <h3 className="card-t muv-alt-baslik">Görev ve toplantı<span className="count">{gorevler.length}</span></h3>
          <span className="grow" />
          <button type="button" className="btn sm" onClick={() => yeni.ac("Görev")}>Görev ekle</button>
        </div>
        {gorevler.length === 0 ? BOS(ozet.gorevler.length === 0 ? "Bu müvekkilin görevi ya da toplantısı yok." : "Aramaya uyan görev yok.") : null}
        <ul className="rows">
          {gorevler.map((g) => <GorevSatiri key={g.kayit} g={g} gun={gun} simdi={simdi} dosya={g.dosyaNo} dosyaBagi />)}
        </ul>
      </section>
      <section aria-label="Not">
        <div className="bel-head">
          <h3 className="card-t muv-alt-baslik">Not<span className="count">{notlar.length}</span></h3>
          <span className="grow" />
          <button type="button" className="btn sm" onClick={() => yeni.ac("Not", { muvekkil })}>Not ekle</button>
        </div>
        {notlar.length === 0 ? BOS(ozet.notlar.length === 0 ? "Bu müvekkilin notu yok." : "Aramaya uyan not yok.") : null}
        <ul className="rows">
          {notlar.map((n) => <NotSatiri key={n.kayit} n={n} dosya={n.bagli} simdi={simdi} bagli={n.bagli !== muvekkil ? n.bagli : ""} />)}
        </ul>
      </section>
    </div>
  );
}

/** Takvim: the coming hearings and open süreler across the client's open dosyalar, nearest first. */
export function TakvimSekmesi({ ozet, simdi }: { ozet: MuvekkilOzeti; simdi: Date }) {
  const [sorgu, setSorgu] = useState("");
  const aranan = kucuk(sorgu.trim());
  if (ozet.takvim.length === 0) return <div className="muv-bos-kutu"><p>Yaklaşan duruşma ya da süre yok.</p></div>;
  const l = ozet.takvim.filter((r) => icerir(`${r.zaman} ${r.ne} ${r.alt} ${r.dosya}`, aranan));
  return (
    <div>
      <Cubuk ad="Takvim" yerTutucu="Duruşma, süre, mahkeme ara" sorgu={sorgu} onSorgu={setSorgu} say={`${l.length} kayıt`} />
      {l.length === 0 ? BOS("Aramaya uyan kayıt yok.") : null}
      <ul className="rows nx-list" aria-label="Yaklaşan duruşma ve süreler">
        {l.map((r) => <TakvimSatiri key={`${r.dosya}-${r.anahtar}`} r={r} simdi={simdi} />)}
      </ul>
    </div>
  );
}

/** Belgeler: the client's Drive folder as it stands, and the document records of its dosyalar (with this session's unsaved drafts). */
export function BelgelerSekmesi({ ozet, muvekkil, drive, simdi }: { ozet: MuvekkilOzeti; muvekkil: string; drive: string; simdi: Date }) {
  const o = useOturum();
  const [sorgu, setSorgu] = useState("");
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const nolar = useMemo(() => new Set(ozet.dosyalar.map((d) => (d.satir.kayit ?? "").toUpperCase())), [ozet.dosyalar]);
  const satirlar = useMemo(() => {
    const bellek = taslaklar.filter((t) => kayitsizMi(t) && nolar.has(t.dosyaNo.toUpperCase())).map((t) => ({ id: t.id, ad: t.ad, dosyaNo: t.dosyaNo, tur: t.sablon }));
    const g = o.magaza && o.profil ? belgeGorunumu(o.magaza, bellek, o.profil.kisa) : null;
    const hepsi = g?.satirlar ?? taslakSatirlari(bellek, o.profil?.kisa ?? "oturum");
    return hepsi.filter((s) => s.dosya !== null && nolar.has(s.dosya.toUpperCase()));
  }, [o.magaza, o.profil, taslaklar, nolar]);
  const aranan = kucuk(sorgu.trim());
  const bulunan = satirlar.filter((s) => icerir(`${s.ad} ${s.dosyaEtiketi} ${s.tur}`, aranan));
  return (
    <div>
      <Cubuk ad="Belgeler" yerTutucu="Belge adı ara" sorgu={sorgu} onSorgu={setSorgu} say={`${bulunan.length} belge`} />
      <h3 className="card-t muv-alt-baslik">Müvekkil klasörü</h3>
      {drive.trim() ? <DriveListesi klasor={drive} /> : (
        <p className="muv-bos">Bu müvekkile Drive klasörü bağlanmamış. <KlasoruSimdiAc muvekkil={muvekkil} /></p>
      )}
      <h3 className="card-t muv-alt-baslik">Dosyalarındaki belgeler<span className="count">{bulunan.length}</span></h3>
      {bulunan.length === 0 ? BOS(satirlar.length === 0 ? "Bu müvekkilin dosyalarında kayıtlı belge yok." : "Aramaya uyan belge yok.") : <BelgeSatirlari satirlar={bulunan} bugun={bugunIso(simdi)} taslaklar={taslaklar} />}
    </div>
  );
}
