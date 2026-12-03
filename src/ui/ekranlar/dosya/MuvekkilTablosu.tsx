import { muvekkilAdi, tuzelMi, type Satir } from "../../../alan/dosya/sorguListe";
import type { enYakinSiradaki } from "./DosyaTablosu";
import { tintOf } from "../../ds/tint";
import { KisiAvatar } from "../../app/KisiAvatar";
import { IkiSatir, Para, Rozet, SayiRozeti, Tablo, TarihHucresi } from "../../ds";

const adres = (r: Satir, sekme?: string): string | undefined => (r.kayit ? `#dosyalar?m=${encodeURIComponent(r.kayit)}${sekme ? `&s=${sekme}` : ""}` : undefined);
const tl = (kurus: number): string => `${(Math.abs(kurus) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`;

/**
 * The Müvekkiller table (release 2.21, picture muvekkiller-renkli): initials in the client's own tint (`tintOf(kayıt no)`), Kişi
 * and Şirket pills, the count of running files in a small pill, Sıradaki, Kalan alacak right-aligned in the look's colour, Sorumlu.
 */
export function MuvekkilTablosu({ kayitlar, siradaki, sorumluAd, sekme }: { /** The tab of the client page a row opens (the "Vekâleti yaklaşan" list opens "vekaletname"). */ sekme?: string; kayitlar: readonly Satir[]; /** The next thing of a client from their files. */ siradaki: (r: Satir) => ReturnType<typeof enYakinSiradaki>; sorumluAd: (kisa: string) => string }) {
  return (
    <Tablo<Satir>
      ad="muvekkiller"
      etiket="Müvekkiller"
      sinif="muv-tablo"
      satirlar={kayitlar}
      anahtar={(r) => `${r.kayit ?? ""}-${r.ad ?? ""}`}
      satirAc={(r) => { const a = adres(r, sekme); if (a) location.hash = a; }}
      satirEylemi="Müvekkili aç"
      sutunlar={[
        {
          id: "ad",
          baslik: "Müvekkil",
          satirBasi: true,
          hucre: (r) => {
            const a = adres(r, sekme);
            const ad = muvekkilAdi(r);
            // the line under the name is the city, only when the record has one (there is no city column: nothing is drawn)
            const sehir = (r.sehir ?? r.il ?? "").trim();
            return <IkiSatir harfler={ad} ton={tintOf(r.kayit || ad)} baslik={a ? <a className="tablo-baglanti" href={a}>{ad}</a> : ad} {...(sehir ? { alt: sehir } : {})} />;
          },
        },
        { id: "tur", baslik: "Tür", alta: true, hucre: (r) => {
          const durum = (r.durum ?? "").trim();
          const durumRozeti = durum !== "" && durum.toLocaleLowerCase("tr") !== "aktif" ? <Rozet ton={/pasif/i.test(durum) ? "grey" : "orange"}>{durum}</Rozet> : null;
          return r.tur || durumRozeti ? <span className="muv-tur">{r.tur ? <Rozet ton={tuzelMi(r.tur) ? "purple" : "teal"}>{tuzelMi(r.tur) ? "Şirket" : "Kişi"}</Rozet> : null}{durumRozeti}</span> : null;
        } },
        { id: "dosya", baslik: "Açık dosya", alta: true, hucre: (r) => (r.suren !== undefined ? <SayiRozeti n={Number(r.suren) || 0} /> : null) },
        {
          id: "sonraki",
          baslik: "Sıradaki",
          alta: true,
          hucre: (r) => {
            const s = siradaki(r);
            return s ? <TarihHucresi metin={s.ust} {...(s.alt ? { alt: s.alt } : {})} {...(s.ton ? { ton: s.ton } : {})} /> : null;
          },
        },
        { id: "alacak", baslik: "Kalan alacak", sag: true, alta: true, hucre: (r) => (r.bakiye !== undefined && r.bakiye !== "" && Number(r.bakiye) < 0 ? <Para metin={tl(Number(r.bakiye))} /> : null) },
        { id: "sorumlu", baslik: "Sorumlu", alta: true, hucre: (r) => (r.sorumlu ? <span className="kisi-adi"><KisiAvatar kisi={r.sorumlu} boyut="sm" /><span className="kisi-adi-ad">{sorumluAd(r.sorumlu)}</span></span> : null) },
      ]}
    />
  );
}
