import { useMemo, useState, useSyncExternalStore } from "react";
import { sorumluKisaYap } from "../../../alan/dosya/sorguListe";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { belgeGorunumu, taslakSatirlari } from "../../../oturum/belgeVeri";
import { useYeni } from "../../app/yeniBaglam";
import { useOturum } from "../../kancalar";
import { BelgeSatirlari } from "../belge/BelgeSatirlari";
import { kayitsizMi, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";
import { ListeCubugu } from "../ortak/ListeCubugu";
import { DosyaTablosu, SATIR_SEKME, TUR_SEKME } from "./DosyaTablosu";
import { Bolum, BolumBos, Dugme } from "../../ds";
import { DriveListesi } from "./DriveListesi";
import { KAPALI_DURUM } from "./IsBlok";
import { GorevSatiri, NotSatiri, TakvimSatiri } from "./IsSatirlari";
import { KlasoruSimdiAc } from "./KlasoruSimdiAc";
import type { MuvekkilOzeti } from "./MuvekkilVeri";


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
  // one table for the client's files, in three groups: Süren dosyalar, Kanun yolunda, Kapanan
  const tabloSatirlari = bulunan.map((d) => ({ ...d.satir, [SATIR_SEKME]: TUR_SEKME[d.tur], _grup: d.grup }));
  const ekipAd = (k: string): string => ekip.find((e) => e.kisa === k)?.ad ?? k;
  if (satirlar.length === 0) {
    return (
      <div className="muv-bos-kutu">
        <p>Bu müvekkilin dosyası yok.</p>
        <button type="button" className="btn sm" onClick={() => yeni.ac("Dosya")}>Yeni dosya</button>
      </div>
    );
  }
  return (
    <div className="dy-yigin">
      <Cubuk ad="Dosyalar" yerTutucu="Dosya, mahkeme, esas no ara" sorgu={sorgu} onSorgu={setSorgu} say={`${bulunan.length} dosya`} />
      {bulunan.length === 0 ? BOS("Aramaya uyan dosya yok.") : null}
      {bulunan.length > 0 ? (
        <DosyaTablosu
          kayitlar={tabloSatirlari}
          zaman={gun}
          sorumluAd={ekipAd}
          ad="muvekkil-dosyalari"
          gruplar={[{ id: "suren", baslik: "Süren dosyalar" }, { id: "kanunYolu", baslik: "Kanun yolunda" }, { id: "kapanan", baslik: "Kapanan" }]}
          grup={(r) => r._grup ?? "suren"}
        />
      ) : null}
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
    <div className="dy-yigin">
      <Cubuk ad="İş" yerTutucu="Görev ya da not ara" sorgu={sorgu} onSorgu={setSorgu} say={`${gorevler.length} görev · ${notlar.length} not`} />
      <Bolum baslik={<>Görev ve toplantı<span className="count">{gorevler.length}</span></>} etiket="Görev ve toplantı" eylemler={<Dugme tur="cerceveli" onClick={() => yeni.ac("Görev")}>Görev ekle</Dugme>}>
        {gorevler.length === 0 ? <BolumBos>{ozet.gorevler.length === 0 ? "Bu müvekkilin görevi ya da toplantısı yok." : "Aramaya uyan görev yok."}</BolumBos> : (
          <ul className="lk-l">
            {gorevler.map((g) => <GorevSatiri key={g.kayit} g={g} gun={gun} simdi={simdi} dosya={g.dosyaNo} dosyaBagi />)}
          </ul>
        )}
      </Bolum>
      <Bolum baslik={<>Not<span className="count">{notlar.length}</span></>} etiket="Not" eylemler={<Dugme tur="cerceveli" onClick={() => yeni.ac("Not", { muvekkil })}>Not ekle</Dugme>}>
        {notlar.length === 0 ? <BolumBos>{ozet.notlar.length === 0 ? "Bu müvekkilin notu yok." : "Aramaya uyan not yok."}</BolumBos> : (
          <ul className="lk-l">
            {notlar.map((n) => <NotSatiri key={n.kayit} n={n} dosya={n.bagli} simdi={simdi} bagli={n.bagli !== muvekkil ? n.bagli : ""} />)}
          </ul>
        )}
      </Bolum>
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
    <div className="dy-yigin">
      <Cubuk ad="Takvim" yerTutucu="Duruşma, süre, mahkeme ara" sorgu={sorgu} onSorgu={setSorgu} say={`${l.length} kayıt`} />
      {l.length === 0 ? BOS("Aramaya uyan kayıt yok.") : (
        <Bolum baslik="Yaklaşan duruşma ve süreler" etiket="Yaklaşan duruşma ve süreler">
          <ul className="lk-l" aria-label="Yaklaşan duruşma ve süreler">
            {l.map((r) => <TakvimSatiri key={`${r.dosya}-${r.anahtar}`} r={r} simdi={simdi} />)}
          </ul>
        </Bolum>
      )}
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
    <div className="dy-yigin">
      <Cubuk ad="Belgeler" yerTutucu="Belge adı ara" sorgu={sorgu} onSorgu={setSorgu} say={`${bulunan.length} belge`} />
      <Bolum baslik="Müvekkil klasörü">
        {drive.trim() ? <DriveListesi klasor={drive} /> : (
          <BolumBos>Bu müvekkile Drive klasörü bağlanmamış. <KlasoruSimdiAc muvekkil={muvekkil} /></BolumBos>
        )}
      </Bolum>
      {bulunan.length === 0 ? (
        <Bolum baslik="Dosyalarındaki belgeler"><BolumBos>{satirlar.length === 0 ? "Bu müvekkilin dosyalarında kayıtlı belge yok." : "Aramaya uyan belge yok."}</BolumBos></Bolum>
      ) : (
        <BelgeSatirlari baslik={<>Dosyalarındaki belgeler<span className="count">{bulunan.length}</span></>} satirlar={bulunan} bugun={bugunIso(simdi)} taslaklar={taslaklar} />
      )}
    </div>
  );
}
