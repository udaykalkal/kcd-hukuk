import type { AcikSure } from "../../../alan/sure/sorgular";
import { gunMetni, tarihOku } from "../../../cekirdek/tarih";
import { KARSI, MERCI } from "./dosyaTur";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { gercekAsama } from "../../../alan/dosya/sorguAsama";
import type { GecmisSatiri } from "../../../alan/dosya/gecmis";

type Satir = Readonly<Record<string, string>>;
export interface RaporBolumu {
  id: "durum" | "yapilan" | "siradaki" | "degerlendirme" | "beklenen" | "para";
  baslik: string;
  metin: string;
  acik: boolean;
}

const iso = (s: string | undefined): string => {
  const t = tarihOku(s ?? "");
  return t.ok ? t.deger : "";
};
const gunSaat = (d: Satir): string => [gunMetni(iso(d.tarih)), d.saat].filter(Boolean).join(" saat ");

/**
 * The past events of a file the client may be told, from its history: a served notice ("tebligat") and a filing that was sent
 * (a document record marked Gönderildi, Sunuldu or Teslim; a draft never). Tasks, notes and payments are the office's own and stay out.
 */
function gecmisOlaylari(gecmis: readonly GecmisSatiri[], gun: string): { tarih: string; metin: string }[] {
  const cikti: { tarih: string; metin: string }[] = [];
  for (const e of gecmis) {
    if (!e.tarih || e.tarih >= gun) continue;
    if (e.tur === "teblig") {
      const konu = e.baslik.replace(/^Tebliğ:?\s*/i, "").trim();
      cikti.push({ tarih: e.tarih, metin: `${gunMetni(e.tarih)} tarihli tebligat${konu ? `: ${konu}` : " alındı"}.` });
    } else if (e.tur === "belge" && /g[öo]nderildi|sunuldu|teslim/i.test(e.durum ?? "")) {
      const [tur = "", kanal = ""] = (e.ayrinti ?? "").split(" · ");
      cikti.push({ tarih: e.tarih, metin: `${gunMetni(e.tarih)} tarihinde ${e.baslik}${kanal ? ` ${kanal} yoluyla` : ""} ${/dilek[cç]e/i.test(tur) ? "sunuldu" : "gönderildi"}.` });
    }
  }
  return cikti;
}

/**
 * The first draft of a client's case report: only facts of the file the client may see, each part editable before
 * printing. Internal notes, office tasks and the machine-written case summary are never read here.
 */
export function raporTaslagi(g: { tur: DosyaTur; satir: Satir; durusmalar: readonly Satir[]; sureler: readonly AcikSure[]; masrafAcigi: string; gun: string; /** The file's history (`dosyaGecmisi`): its served notices and sent filings are the past events beside the held hearings. */ gecmis?: readonly GecmisSatiri[] }): { konu: [string, string][]; bolumler: RaporBolumu[] } {
  const s = g.satir;
  const konu = ([[MERCI[g.tur], s.merci], ["Dosya no", s.esas], ["Konu", s.konu], ["Müvekkil", s.muvekkil], [KARSI[g.tur], s.karsi]] as [string, string | undefined][]).filter((x): x is [string, string] => !!x[1]?.trim());
  const gecerli = g.durusmalar.filter((d) => iso(d.tarih) && !/[iİ]ptal/i.test(d.durum ?? ""));
  const durusmaOlay = gecerli.filter((d) => iso(d.tarih) < g.gun).map((d) => ({ tarih: iso(d.tarih), metin: `${gunMetni(iso(d.tarih))} tarihli duruşma yapıldı.${d.sonuc?.trim() ? ` ${d.sonuc.trim()}` : ""}` }));
  const yapilan = [...durusmaOlay, ...gecmisOlaylari(g.gecmis ?? [], g.gun)]
    .map((o, i) => ({ o, i }))
    .sort((a, b) => a.o.tarih.localeCompare(b.o.tarih) || a.i - b.i)
    .map((x) => x.o.metin);
  const gecmisDurusma = durusmaOlay.length > 0;
  const siradaki = [
    ...gecerli.filter((d) => iso(d.tarih) >= g.gun).sort((a, b) => iso(a.tarih).localeCompare(iso(b.tarih))).map((d) => `Duruşma: ${gunSaat(d)}.`),
    ...g.sureler.filter((x) => !x.karsi).map((x) => `${x.baslik}: son gün ${gunMetni(x.sonGun)}.`),
  ];
  // the stage cell also holds the office's own notes: only the name of a known step may reach the client
  const asama = gercekAsama(g.tur, { durum: s.durum ?? "", asama: s.asama ?? "", gecmisDurusma });
  const durum = [s.durum?.trim() ? `Dosyanın durumu: ${s.durum.trim()}.` : "", asama ? `Dosyanız şu anda ${asama} aşamasındadır.` : ""].filter(Boolean).join(" ");
  const b = (id: RaporBolumu["id"], baslik: string, metin: string, acik = true): RaporBolumu => ({ id, baslik, metin, acik });
  return {
    konu,
    bolumler: [
      b("durum", "Dosyanın Güncel Durumu", durum),
      b("yapilan", "Bugüne Kadar Yapılan İşlemler", yapilan.join("\n")),
      b("siradaki", "Önümüzdeki Aşamalar ve Tarihler", siradaki.join("\n")),
      b("degerlendirme", "Hukuki Değerlendirmemiz", ""),
      b("beklenen", "Sizden Beklenenler", ""),
      b("para", "Masraf Durumu", g.masrafAcigi ? `Masraf hesabınızda ${g.masrafAcigi} açık bulunmaktadır.` : "", false),
    ],
  };
}
