// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { KontrolBulgusu } from "../../../alan/belge/sorgular";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import type { Oturum } from "../../../oturum/oturum";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { dogrulanacakKur } from "./dogrulanacak";
import { yaz, odakla } from "./kagitTest";
import { taslakBul, taslakMetinden, taslakSil, taslaklariDinle, taslaklarOku } from "./taslakDurum";

type Drive = NonNullable<Awaited<ReturnType<Oturum["drive"]>>>;

const KARAR = "Yargıtay 9. HD kararı";
const bulgu = (o: Partial<KontrolBulgusu>): KontrolBulgusu => ({ paragraf: 2, seviye: "hata", tur: "atif", metin: "9. HD kararı", aciklama: "Bu karar istekte verilen içtihat kararları ve okunan belgeler arasında yok; uydurma olabilir.", ...o });

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return <p>silindi</p>;
  return <BelgePencere taslak={taslak} mode="page" simdi="2026-11-22" kim="oturum" dosya={{ kayitNo: taslak.dosyaNo }} />;
}

async function bagliOturum(yuklenen: string[]) {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  await t.oturum.komut("ayarYaz", { komutId: "a1", anahtar: "driveYerleri", deger: JSON.stringify({ dosyasiz: "klasor-1" }) });
  const drive: Drive = {
    yukle: async (g) => (yuklenen.push(g.ad), { ok: true, deger: { id: "f1", ad: g.ad, mime: g.mime, url: "https://drive.example/f1" } }),
    oku: async () => ({ ok: false, kod: "baglanti_yok" }),
    listele: async () => ({ ok: false, kod: "baglanti_yok" }),
    kopyala: async () => ({ ok: false, kod: "baglanti_yok" }),
    copeAt: async () => ({ ok: false, kod: "baglanti_yok" }),
  };
  return { ...t.oturum, drive: async () => drive };
}

function ac(oturum: Oturum, bulgular: KontrolBulgusu[], notlar: string[] = []) {
  const metin = `Sayın Mahkemeye\n\n${KARAR} uyarınca talep kabul edilmelidir. Dava 25.03.2025 tarihinde açılmıştır. TBK m. 117 uygulanır.\n\nSaygılarımla`;
  const t = taslakMetinden("Cevap dilekçesi", metin, "2026-11-22T10:00:00Z", "oturum", "D-0001");
  dogrulanacakKur(t, { kontrolNotlari: notlar, bulgular }, metin);
  render(<OturumSaglayici oturum={oturum}><Bagli id={t.id} /></OturumSaglayici>);
  return t.id;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
  cleanup();
});

describe("16-U-08: the findings of the program's checker in the document window", () => {
  it("the yellow Doğrulanacak chip counts the findings, the Kontrol list names each and the lawyer's checks stay folded", async () => {
    ac(await bagliOturum([]), [bulgu({}), bulgu({ paragraf: 2, seviye: "uyari", tur: "olgu", metin: "25.03.2025", aciklama: "Bu tarih dosya bilgilerinde ve okunan belgelerde görülmedi." }), bulgu({ seviye: "bilgi", tur: "mevzuat", metin: "TBK m. 117", aciklama: "Madde numarasını güncel mevzuattan doğrulayın." })], ["Karar numarasını doğrulayın"]);
    const chip = await screen.findByRole("button", { name: /^Doğrulanacak 2$/ });
    fireEvent.click(chip);
    const liste = await screen.findByText(/Karar atfı: 9\. HD kararı/);
    expect(liste).toBeTruthy();
    expect(screen.getByText(/Olgu: 25\.03\.2025/)).toBeTruthy();
    expect(screen.getByText(/Mevzuat: TBK m\. 117/)).toBeTruthy();
    expect(screen.getByText("Asistanın kontrol notları (1)")).toBeTruthy();
    // the lawyer's checks are not in the paper
    expect(document.querySelector(".bw-kagit-yer")?.textContent).not.toContain("Karar numarasını doğrulayın");
  });

  it("a red finding is shown before Drive'a kaydet goes on; nothing is blocked: Yine de kaydet saves", async () => {
    const yuklenen: string[] = [];
    const id = ac(await bagliOturum(yuklenen), [bulgu({})]);
    await waitFor(() => expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" }));
    const pencere = screen.getByRole("dialog", { name: "Drive’a kaydet" });
    await act(async () => {
      fireEvent.click(within(pencere).getByRole("button", { name: "Kaydet" }));
    });
    const uyari = await screen.findByText(/1 kırmızı bulgu var \(Karar atfı: 9\. HD kararı/);
    expect(uyari.textContent).toContain("Kontrol sekmesinde işaretli.");
    expect(yuklenen).toHaveLength(0);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Yine de kaydet" }));
    });
    await waitFor(() => expect(yuklenen).toHaveLength(1));
    expect(taslakBul(id)?.drive).toBeTruthy();
  });

  it("yellow findings alone do not stop a save, and rewriting the flagged words clears the finding", async () => {
    const yuklenen: string[] = [];
    ac(await bagliOturum(yuklenen), [bulgu({ seviye: "uyari" })]);
    await screen.findByRole("button", { name: /^Doğrulanacak 1$/ });
    await waitFor(() => expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" }));
    await act(async () => {
      fireEvent.click(within(screen.getByRole("dialog", { name: "Drive’a kaydet" })).getByRole("button", { name: "Kaydet" }));
    });
    await waitFor(() => expect(yuklenen).toHaveLength(1));
    yaz(odakla(`${KARAR} uyarınca talep kabul edilmelidir. Dava 25.03.2025 tarihinde açılmıştır. TBK m. 117 uygulanır.`), "Talep kabul edilmelidir.");
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Doğrulanacak/ })).toBeNull());
  });

  it("16-U-08b: a decision that is not among the supplied ones gets ONE notice, not the old atıf notice and a red finding saying the same", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    await t.oturum.komut("ayarYaz", { komutId: "a1", anahtar: "driveYerleri", deger: JSON.stringify({ dosyasiz: "klasor-1" }) });
    const metin = "Sayın Mahkemeye\n\nYargıtay 9. HD, E. 2021/4567 K. 2022/890 sayılı kararı uyarınca talep reddedilmelidir.\n\nSaygılarımla";
    const tk = taslakMetinden("Cevap dilekçesi", metin, "2026-11-22T10:00:00Z", "oturum", "D-0001");
    dogrulanacakKur(tk, { kontrolNotlari: [], bulgular: [bulgu({ metin: "E. 2021/4567 K. 2022/890" })] }, metin);
    render(<OturumSaglayici oturum={{ ...t.oturum, drive: async () => ({ yukle: async () => ({ ok: false as const, kod: "baglanti_yok" as const }), oku: async () => ({ ok: false, kod: "baglanti_yok" }), listele: async () => ({ ok: false, kod: "baglanti_yok" }), kopyala: async () => ({ ok: false, kod: "baglanti_yok" }), copeAt: async () => ({ ok: false, kod: "baglanti_yok" }) }) }}><Bagli id={tk.id} /></OturumSaglayici>);
    await waitFor(() => expect(screen.getByRole("button", { name: "Drive’a kaydet" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Drive’a kaydet" }));
    await act(async () => {
      fireEvent.click(within(screen.getByRole("dialog", { name: "Drive’a kaydet" })).getByRole("button", { name: "Kaydet" }));
    });
    const uyari = await screen.findByText(/atıf kontrolden geçmedi/);
    expect(uyari.textContent).not.toContain("kırmızı bulgu");
    fireEvent.click(screen.getByRole("button", { name: /^Doğrulanacak 1$/ }));
    // the Kontrol list names the decision once
    expect(screen.getAllByText(/E\. 2021\/4567 K\. 2022\/890/).filter((e) => e.closest(".bw-kontrol"))).toHaveLength(1);
  });
});

