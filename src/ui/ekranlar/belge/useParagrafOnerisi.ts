import { useEffect, useRef, useState } from "react";
import { oneriSil, secimBaglami, secimIstemiAyrik, type Taslak } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { AGENT_TALIMAT_SAYISI, talimatEkle, talimatlariOku, talimatlariYaz } from "../../../oturum/agentTalimat";
import { asistanIste } from "../../../servis/asistanIste";
import type { useOturumOpsiyonel } from "../../kancalar";
import type { AgentAkisi, AgentIslemleri } from "./BelgeParagraf";
import { metniDegistir, taslakYaz } from "./taslakDurum";

/** The suggestion for one paragraph (the line of the paper's menu): the question, the waiting, the answer that waits for Uygula. */
export function useParagrafOnerisi(g: {
  oturum: ReturnType<typeof useOturumOpsiyonel>;
  simdi: string;
  guncel: () => Taslak;
  degistir: (f: (t: Taslak) => Taslak) => void;
  /** The Şablon check starts with the first applied suggestion. */
  sablonBasla: () => void;
}) {
  const { oturum, simdi, guncel, degistir, sablonBasla } = g;
  const [agent, setAgent] = useState<{ id: string; akan: string; dusunuyor: boolean } | null>(null);
  const [agentHata, setAgentHata] = useState<{ id: string; metin: string } | null>(null);
  const [gecen, setGecen] = useState(0);
  // the person's last instructions, kept on this device
  const kisi = oturum?.profil?.eposta ?? "";
  const [talimatlar, setTalimatlar] = useState<string[]>(() => (typeof localStorage === "undefined" ? [] : talimatlariOku(localStorage, kisi)));
  useEffect(() => {
    setTalimatlar(typeof localStorage === "undefined" ? [] : talimatlariOku(localStorage, kisi));
  }, [kisi]);
  const durdurucu = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!agent) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent !== null]);

  async function agentIste(id: string, talimat: string) {
    if (!oturum || agent) return;
    const yeniListe = talimatEkle(talimatlar.slice(0, AGENT_TALIMAT_SAYISI), talimat);
    setTalimatlar(yeniListe);
    if (typeof localStorage !== "undefined") talimatlariYaz(localStorage, kisi, yeniListe);
    const t = guncel();
    const p = t.paragraflar.find((x) => x.id === id);
    if (!p) return;
    // the question holds the instruction only; the paragraph (with its neighbours) travels as `secim`, fenced by the request builder
    const { soru } = secimIstemiAyrik(talimat, p.metin, 1);
    const secim = secimBaglami(t.paragraflar, [id]);
    const kes = new AbortController();
    durdurucu.current = kes;
    let toplanan = "";
    setAgent({ id, akan: "", dusunuyor: false });
    setAgentHata(null);
    try {
      const s = await asistanIste(
        oturum.islem,
        { is: "duzenle", soru, secim, kip: "belge", tekAtim: true, belgeler: [], ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}) },
        simdi,
        {
          parca: (x) => {
            if (!x) {
              setAgent((a) => (a ? { ...a, dusunuyor: true } : a));
              return;
            }
            toplanan += x;
            setAgent((a) => (a ? { ...a, akan: toplanan } : a));
          },
          sinyal: kes.signal,
        },
      );
      if (s.durum === "yanit") {
        const yeni = s.metin.trim();
        if (!yeni) setAgentHata({ id, metin: "Model boş yanıt verdi. Yeniden deneyin." });
        else if (guncel().paragraflar.find(x => x.id === id) !== p || guncel().id !== t.id) setAgentHata({id,metin:"Paragraf değişti. Güncel metin için tekrar öneri isteyin."});
        else taslakYaz({ ...guncel(), oneri: { paragrafId: id, eski: p.metin, yeni, talimat, model: s.model } });
      } else if (s.durum === "okunamadi") setAgentHata({ id, metin: "Belge okunamadı; istek gönderilmedi." });
      else if (s.kod === "claude_durduruldu") setAgentHata({ id, metin: "Durduruldu." });
      else setAgentHata({ id, metin: s.kod === "anahtar_red" || s.kod === "anahtar_yok" ? "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan anahtarınızı girin." : hataMetni(s.kod, s.p) });
    } finally {
      durdurucu.current = null;
      setAgent(null);
    }
  }

  const akis: AgentAkisi | null = agent ? { akan: agent.akan, dusunuyor: agent.dusunuyor, gecen } : null;

  const islem: AgentIslemleri = {
    agentIste: (id, talimat) => void agentIste(id, talimat),
    durdur: () => durdurucu.current?.abort(),
    uygula() {
      const o = guncel().oneri;
      if (o && (guncel().gonderim || guncel().paragraflar.find(p => p.id === o.paragrafId)?.metin !== o.eski)) return setAgentHata({id:o.paragrafId,metin:"Paragraf değişti. Güncel metin için tekrar öneri isteyin."});
      if (o) degistir((t) => metniDegistir(t, o.paragrafId, o.yeni));
      if (o && guncel().kalip) sablonBasla();
    },
    vazgec: () => taslakYaz(oneriSil(guncel())),
  };

  return { agent, agentHata, akis, islem, talimatlar };
}
