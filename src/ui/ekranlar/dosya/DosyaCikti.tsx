import type { DosyaNot, DosyaGorev } from "../../../alan/kayit/sorgular";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import type { AcikSure } from "../../../alan/sure/sorgular";
import { gunMetni } from "../../../cekirdek/tarih";
import { KagitYazdir } from "../ortak/KagitYazdir";
import { KARSI, MERCI, TUR_AD } from "./dosyaTur";

type Satir = Readonly<Record<string, string>>;

/**
 * A case on paper (publish 2.5): what a lawyer takes into a hearing or a client meeting. Only what the file page already
 * shows; empty parts are left out.
 */
export function DosyaCikti({ tur, satir, durusmalar, sureler, gorevler, notlar, para, ozet, bugunMetni, onBitti }: {
  tur: DosyaTur;
  satir: Satir;
  durusmalar: readonly Satir[];
  sureler: readonly AcikSure[];
  gorevler: readonly DosyaGorev[];
  notlar: readonly DosyaNot[];
  para: readonly string[];
  ozet: string;
  bugunMetni: string;
  onBitti: () => void;
}) {
  const bilgiler: [string, string | undefined][] = [
    ["Kayıt no", satir.kayit], [MERCI[tur], satir.merci], ["Esas", satir.esas], ["Konu", satir.konu],
    [KARSI[tur], satir.karsi], ["Durum", satir.durum], ["Aşama", satir.asama], ["Sorumlu", satir.sorumlu], ["Büro", satir.buro],
  ];
  const bolumler: { ad: string; maddeler: string[] }[] = [
    { ad: "Yaklaşan duruşmalar", maddeler: durusmalar.map((d) => [d.tarih, d.saat].filter(Boolean).join(" ")) },
    { ad: "Açık süreler", maddeler: sureler.map((s) => `${gunMetni(s.sonGun)} · ${s.baslik}`) },
    { ad: "Açık görevler", maddeler: gorevler.map((g) => [/^\d{4}-\d{2}-\d{2}$/.test(g.son) ? gunMetni(g.son) : g.son, g.gorev, g.sorumlu].filter(Boolean).join(" · ")) },
  ];
  const acikIsYok = bolumler.every((b) => b.maddeler.length === 0);
  bolumler.push({ ad: "Para", maddeler: [...para] }, { ad: "Notlar", maddeler: notlar.map((n) => [n.tarih, n.metin, n.kim].filter(Boolean).join(" · ")) });
  return (
    <KagitYazdir onBitti={onBitti}>
      <h1>{[satir.muvekkil, satir.karsi].filter(Boolean).join(" – ") || satir.kayit}</h1>
      <p className="hk-yazdir-tarih">{TUR_AD[tur]} özeti · Yazdırma: {bugunMetni}</p>
      <ul className="hk-yazdir-girdi">
        {bilgiler.filter(([, d]) => (d ?? "").trim()).map(([ad, d]) => <li key={ad}><span>{ad}</span> <strong>{d}</strong></li>)}
      </ul>
      {ozet.trim() ? <section><h2>Dava özeti</h2><p className="hk-yazdir-metin">{ozet}</p></section> : null}
      {acikIsYok ? <p>Yaklaşan duruşma, açık süre ya da görev yok.</p> : null}
      {bolumler.filter((b) => b.maddeler.length > 0).map((b) => (
        <section key={b.ad}>
          <h2>{b.ad}</h2>
          <ul>{b.maddeler.map((m, i) => <li key={`${i}-${m}`}>{m}</li>)}</ul>
        </section>
      ))}
    </KagitYazdir>
  );
}
