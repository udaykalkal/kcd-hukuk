import { belgeKontrolu, sabitKalip, sablondanTaslakIcerigi, type KontrolSonucu } from "../../../alan/belge/sorgular";
import type { MesajEk } from "../belge/sohbetDurum";
import { dogrulanacakKur } from "../belge/dogrulanacak";
import { taslakBul, taslakYaz } from "../belge/taslakDurum";
import { kagitDosyasi } from "../belge/kagitDosya";
import type { KontrolKurali } from "../../../alan/hukuk/kontrolKurallari";
import type { Oturum } from "../../../oturum/oturum";

/**
 * What "Belge olarak aç" needs from an answer: the paper without the lawyer's checks (the part after `---`), and a step to run once
 * the draft exists. The answer was checked when it arrived, with the lawyer's own question as one of the sources, so a date or
 * amount he typed is never reported as unseen; an answer that arrived without a check (an old conversation) is checked here the
 * same way. The findings stay beside the draft (shown, never blocking, never corrected) and a template's pattern (`kalip`) is put
 * on the draft so "Şablona uygun" stays live in the editor.
 */
export function belgeAcHazirla(metin: string, ek: Pick<MesajEk, "baslik" | "kontrol" | "sablon"> & { /** The office's confirmed legal rows, asked only when the answer carries no check of its own (20-UA-03). */ kurallar?: () => readonly KontrolKurali[] | undefined }): { metin: string; sonra: (taslakId: string, islem: Pick<Oturum, "belgeMetni">, baglam: { simdi: string; dosyaNo?: string }) => Promise<void> } {
  const kurallar = ek.kontrol ? undefined : ek.kurallar?.();
  const kontrol: Pick<KontrolSonucu, "temizMetin" | "kontrolNotlari" | "bulgular"> = ek.kontrol ?? belgeKontrolu(metin, { kaynaklar: [{ ad: "Avukatın sorusu", metin: ek.baslik }], ...(kurallar ? { kurallar } : {}) });
  return {
    metin: kontrol.temizMetin,
    async sonra(taslakId, islem, baglam) {
      const t = taslakBul(taslakId);
      if (!t) return;
      dogrulanacakKur(t, kontrol, kontrol.temizMetin);
      if (!ek.sablon) return;
      try {
        const r = await islem.belgeMetni(ek.sablon.id);
        const guncel = taslakBul(taslakId);
        if (!r.ok || !guncel) return;
        const icerik = sablondanTaslakIcerigi(r.deger.metin, kagitDosyasi("dava", { kayit: baglam.dosyaNo ?? "" }), baglam.simdi);
        // a template that marks no place is only an example: the paper is not held to its words
        if (sabitKalip(icerik.kalip)) taslakYaz({ ...guncel, kalip: icerik.kalip });
      } catch {
        /* the draft stays without the pattern; nothing is blocked */
      }
    },
  };
}
