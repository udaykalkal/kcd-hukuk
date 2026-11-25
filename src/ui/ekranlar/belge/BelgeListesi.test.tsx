// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { Kabuk } from "../../app/Kabuk";
import { OturumSaglayici } from "../../kancalar";
import { taslakMetinden, taslaklariTemizle } from "./taslakDurum";

beforeEach(() => {
  localStorage.setItem("kcd2:tercihler", JSON.stringify({ tema: "acik", kilit: 15, sayfa: "ben", saglayici: "claude", giris: "agentsiz", kisi: "" }));
  history.replaceState(null, "", "#belgeler");
});
afterEach(() => {
  cleanup();
  taslaklariTemizle();
  localStorage.clear();
});

async function hazir(): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  await t.oturum.komut("belgeKaydet", { komutId: "b1", dosya: "D-0001", ad: "Cevap v1.docx", tur: "dilekçe", driveId: "drv-1" });
  t.ileri(120_000);
  await t.oturum.komut("belgeKaydet", { komutId: "b2", ad: "İhtarname v1.pdf", tur: "ihtarname", driveId: "drv-2" });
  t.ileri(120_000);
  return t;
}
const ac = (t: SahteOturum) =>
  render(
    <OturumSaglayici oturum={t.oturum}>
      <Kabuk simdi={new Date("2026-11-23T07:00:00Z")} />
    </OturumSaglayici>,
  );
const satirlar = (t: SahteOturum) => (t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "BELGE KAYITLARI") as string[][]).slice(1);
const satir = (ad: string) => screen.getByText(ad).closest(".bl-satir") as HTMLElement;
const menu = async (ad: string, madde: string) => {
  fireEvent.click(within(satir(ad)).getByRole("button", { name: `${ad} işlemleri` }));
  await act(async () => {
    fireEvent.click(await screen.findByRole("menuitem", { name: madde }));
  });
};

describe("Belgeler", () => {
  it("not connected: says so, nothing is invented", () => {
    ac(sahteOturum());
    expect(screen.getByText(/Önce tablolara bağlanın/)).toBeTruthy();
  });

  it("an empty connected list says what to do", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    expect(await screen.findByText("Henüz belge yok")).toBeTruthy();
    expect(screen.getByText(/Yeni belge/, { selector: "p" })).toBeTruthy();
  });

  it("two lines per row: the title, then dosya · müvekkil · tür, and the count says how many", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    expect(satir("Cevap v1.docx").querySelector(".dl2-l2")?.textContent).toContain("dilekçe");
    expect(satir("İhtarname v1.pdf").querySelector(".dl2-l2")?.textContent).toContain("Dosyasız");
    expect(screen.getByRole("status").textContent).toBe("2 belge");
  });

  it("the search folds Turkish letters and the address keeps it", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    fireEvent.change(screen.getByLabelText("Belge ara"), { target: { value: "IHTARNAME" } });
    await waitFor(() => expect(screen.queryByText("Cevap v1.docx")).toBeNull());
    expect(screen.getByText("İhtarname v1.pdf")).toBeTruthy();
    expect(location.hash).toBe("#belgeler?ara=IHTARNAME");
  });

  it("a saved view chip narrows the list, and Tümü brings it back", async () => {
    const t = await hazir();
    taslakMetinden("Yeni taslak", "Sayın Mahkeme", "2026-11-23T07:00:00Z", "AY", "D-0001");
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    fireEvent.click(screen.getByRole("button", { name: "Kaydedilmemiş" }));
    expect(screen.getByText("Yeni taslak")).toBeTruthy();
    expect(screen.queryByText("Cevap v1.docx")).toBeNull();
    expect(location.hash).toBe("#belgeler?gor=kaydedilmedi");
    fireEvent.click(screen.getByRole("button", { name: "Drive’da" }));
    expect(screen.getByText("Cevap v1.docx")).toBeTruthy();
    expect(screen.queryByText("Yeni taslak")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tümü" }));
    expect(screen.getByText("Yeni taslak")).toBeTruthy();
  });

  it("a filter is chosen in the Filtreler panel, shows as a chip, and the chip removes it", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    fireEvent.click(screen.getByRole("button", { name: /^Filtreler/ }));
    const panel = screen.getByRole("dialog", { name: "Filtreler" });
    // only the groups the data has: no kanal yet, but tür, dosya and yazan
    expect(within(panel).getByText("Tür")).toBeTruthy();
    expect(within(panel).queryByText("Kanal")).toBeNull();
    fireEvent.click(within(panel).getByLabelText("ihtarname"));
    expect(screen.queryByText("Cevap v1.docx")).toBeNull();
    expect(screen.getByText("İhtarname v1.pdf")).toBeTruthy();
    expect(location.hash).toBe("#belgeler?tur=ihtarname");
    fireEvent.click(within(panel).getByRole("button", { name: "Uygula" }));
    fireEvent.click(screen.getByRole("button", { name: "Tür: ihtarname süzgecini kaldır" }));
    expect(screen.getByText("Cevap v1.docx")).toBeTruthy();
  });

  it("the sort by name puts the rows in Turkish order", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    fireEvent.change(screen.getByLabelText("Sırala"), { target: { value: "ad" } });
    const adlar = [...document.querySelectorAll(".bl-satir .dl2-l1")].map((x) => x.textContent);
    expect(adlar).toEqual(["Cevap v1.docx", "İhtarname v1.pdf"]);
  });

  it("the three states carry the Belge window's chip: unsaved warns, Drive'da has its version, Sunuldu has channel and day", async () => {
    const t = await hazir();
    taslakMetinden("Yeni taslak", "Sayın Mahkeme", "2026-11-23T07:00:00Z", "AY", "D-0001");
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    const taslak = within(satir("Yeni taslak")).getByText("Taslak · kaydedilmedi");
    expect(taslak.className).toContain("warn");
    expect(within(satir("Cevap v1.docx")).getByText("Drive'da · v1").className).toContain("good");
    await menu("Cevap v1.docx", "Sunuldu olarak işaretle");
    const f = await screen.findByRole("dialog", { name: "Sunuldu olarak işaretle" });
    fireEvent.change(within(f).getByLabelText("Kanal"), { target: { value: "UYAP" } });
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "İşaretle" }));
    });
    await waitFor(() => expect(satirlar(t).some((r) => r.includes("Gönderildi"))).toBe(true));
    await waitFor(() => expect(within(satir("Cevap v1.docx")).getByText("Sunuldu · UYAP · 23.11.2026").className).toContain("good"));
    // a sunuldu record's own removal is not offered at all (the menu shows only what is valid for the state)
    fireEvent.click(within(satir("Cevap v1.docx")).getByRole("button", { name: "Cevap v1.docx işlemleri" }));
    expect(await screen.findByRole("menuitem", { name: "Bilgisini düzelt" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Kaydı kaldır" })).toBeNull();
  });

  it("this session's unsaved drafts come first under their own heading with the reminder, and a row opens the document", async () => {
    const t = await hazir();
    const taslak = taslakMetinden("Cevap dilekçesi", "Sayın Mahkeme\n\nCevap metni", "2026-11-23T07:00:00Z", "AY", "D-0001");
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    const grup = screen.getByRole("region", { name: "Kaydedilmemiş taslaklar" });
    expect(within(grup).getByText("Cevap dilekçesi")).toBeTruthy();
    expect(grup.textContent).toContain("Sayfa yenilenirse kaybolur");
    const hepsi = [...document.querySelectorAll(".bl-satir .dl2-l1")].map((x) => x.textContent);
    expect(hepsi[0]).toBe("Cevap dilekçesi");
    const baglanti = within(grup).getByText("Cevap dilekçesi").closest("a") as HTMLAnchorElement;
    expect(baglanti.getAttribute("href")).toBe(`#belgeler?b=${taslak.id}`);
    await act(async () => {
      fireEvent.click(baglanti);
    });
    await waitFor(() => expect(location.hash).toBe(`#belgeler?b=${taslak.id}`));
    expect(await screen.findByRole("button", { name: /Drive’a kaydet/ })).toBeTruthy();
  });

  it("an unsaved draft is listed even when no table is read, and Yeni belge opens the Yeni window on Belge", async () => {
    taslakMetinden("Yalnız taslak", "Metin", "2026-11-23T07:00:00Z", "AY", "D-0001");
    ac(sahteOturum());
    expect(screen.getByText("Yalnız taslak")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Kaydedilmemiş taslaklar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Yeni belge/ }));
    expect(await screen.findByRole("dialog", { name: "Yeni" })).toBeTruthy();
  });

  it("a saved row opens its Drive file, and its menu offers Drive'da aç", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    const bag = satir("Cevap v1.docx").querySelector("a.bl-ac") as HTMLAnchorElement;
    expect(bag.href).toBe("https://drive.google.com/file/d/drv-1/view");
    expect(bag.target).toBe("_blank");
    fireEvent.click(within(satir("Cevap v1.docx")).getByRole("button", { name: "Cevap v1.docx işlemleri" }));
    expect(await screen.findByRole("menuitem", { name: "Drive’da aç" })).toBeTruthy();
  });

  it("a record is removed into the removal log; its Drive file is not touched", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    await menu("Cevap v1.docx", "Kaydı kaldır");
    const f = await screen.findByRole("dialog", { name: "Kaydı kaldır" });
    expect(f.textContent).toContain("Drive’daki dosyaya dokunulmaz");
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Kaldır" }));
    });
    await waitFor(() => expect(JSON.stringify(t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "SİLİNENLER"))).toContain("BK-"));
  });

  it("the info of a row is corrected from its menu", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("Cevap v1.docx"));
    await menu("İhtarname v1.pdf", "Bilgisini düzelt");
    const f = await screen.findByRole("dialog", { name: "Belge bilgisini düzelt" });
    fireEvent.change(within(f).getByLabelText("Yeni değer"), { target: { value: "İhtarname v2.pdf" } });
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Kaydet" }));
    });
    await waitFor(() => expect(satirlar(t).some((r) => r.includes("İhtarname v2.pdf"))).toBe(true));
  });
});
