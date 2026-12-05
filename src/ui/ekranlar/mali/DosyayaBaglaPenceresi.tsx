import { useMemo, useState } from "react";
import { baglantiNolari, dosyaSatirlari } from "../../../alan/dosya/sorgular";
import type { MaliSatir } from "../../../alan/mali/tip";
import { gorunenMahkeme } from "../../../alan/yazim/sorgular";
import { kayitAnahtari } from "../../../cekirdek/kayit";
import { alindi, kayitSonucu } from "../../../oturum/kayitSonucu";
import { ofisFotografi } from "../../../oturum/ortak";
import { DOSYA_KUTU } from "../../ikonHaritasi";
import { Pencere, PencereAlt } from "../../ds";
import { useKomut, useSorgu } from "../../kancalar";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { AramaliAlan } from "../ortak/AramaliAlan";
import { uyumaGoreSirala } from "./dosyaOnerisi";
import { gunMetni, paraMetni } from "./maliDurum";

const TURLER = ["dava", "icra", "sorusturma", "arabuluculuk"] as const;
const UYUM_NOTU = { tam: "Mahkeme ve esas uyuyor", esas: "Esas numarası uyuyor", yok: "" } as const;

/**
 * "Dosyaya bağla" of a record that is tied to no file (Mali › Özet): the files whose court and esas no are in the record's words come first, then every
 * file, searchable. A record that already has a müvekkil is offered that müvekkil's files only. Choosing writes the file (and its müvekkil)
 * into the record with the one tie command; the answer is said in the window, a refusal included, and the window stays.
 */
export function DosyayaBaglaPenceresi({ satir, onKapat }: { satir: MaliSatir; onKapat: () => void }) {
  const komut = useKomut();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const [dosya, setDosya] = useState("");
  const [cevap, setCevap] = useState("");
  const adaylar = useMemo(() => {
    const hepsi = okuma ? TURLER.flatMap((t) => dosyaSatirlari(okuma, t).map((d) => Object.assign(d, { tur: t }))) : [];
    const sahibi = satir.muvekkilNo !== "" ? kayitAnahtari(satir.muvekkilNo) : "";
    const uygun = sahibi === "" ? hepsi : hepsi.filter((d) => baglantiNolari(d.muvekkilNo).some((n) => kayitAnahtari(n) === sahibi));
    return uyumaGoreSirala(satir.aciklama, uygun.map((d) => Object.assign(d, { merci: d.merci ?? "", esas: d.esas ?? "" })));
  }, [okuma, satir.aciklama, satir.muvekkilNo]);
  const secenekler = adaylar.map(({ dosya: d, uyum }) => ({
    id: d.kayit ?? "",
    ad: d.merci ? gorunenMahkeme(d.merci) : (d.muvekkil || d.kayit || ""),
    kod: d.kayit ?? "",
    ...DOSYA_KUTU[d.tur],
    ek: [UYUM_NOTU[uyum], d.muvekkil, d.esas].filter(Boolean).join(" · "),
  }));
  const secilen = adaylar.find((x) => x.dosya.kayit === dosya)?.dosya;
  const turAdi = satir.tur === "Masraf" ? "masraf" : "tahsilat";

  async function bagla(): Promise<void> {
    if (!secilen) return;
    const nolar = baglantiNolari(secilen.muvekkilNo);
    const muvekkil = satir.muvekkilNo !== "" ? satir.muvekkilNo : (nolar[0] ?? "");
    if (muvekkil === "") { setCevap("Bu dosyaya henüz müvekkil bağlı değil; önce dosyaya müvekkili ekleyin."); return; }
    setCevap("");
    const y = await komut.calistir("kayitMuvekkileBagla", { tur: turAdi, kayitNolar: [satir.kayitNo], muvekkil, dosya: secilen.kayit ?? "" });
    const s = kayitSonucu(y);
    if (y === null) setCevap("Bir işlem sürüyor; birazdan yeniden deneyin.");
    else if (s?.durum === "reddedildi") setCevap(s.cumle);
    else if (alindi(y)) onKapat();
  }

  return (
    <Pencere baslik="Dosyaya bağla" altBaslik={[satir.aciklama || (satir.tur === "Masraf" ? "Masraf" : "Tahsilat"), gunMetni(satir.tarih, satir.ay), paraMetni({ [satir.kod]: satir.tutar })].filter(Boolean).join(" · ")} boyut="S" disKapatir={false} onKapat={onKapat}
      alt={<PencereAlt onVazgec={onKapat} eylem="Bağla" onEylem={() => void bagla()} devreDisi={!secilen} calisiyor={komut.calisiyor} sirasinda="Bağlanıyor…" />}>
      <div className="pencere-form">
        <AramaliAlan id="mb-dosya" etiket="Dosya" bos="Mahkeme, esas, müvekkil ya da numara yazın" secenekler={secenekler} deger={dosya} onDegis={(v) => { setDosya(v); setCevap(""); }} kodluYaz />
        {!secilen ? <p className="small muted">Bir dosya seçin.</p> : null}
        {cevap !== "" ? <p className="small" role="alert">{cevap}</p> : null}
      </div>
    </Pencere>
  );
}
