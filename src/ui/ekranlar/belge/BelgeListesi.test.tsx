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
  sessionStorage.clear();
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
/** A row by its title; a saved row's title is the document's own ("Cevap v1.docx" is "Cevap"). */
const satir = (baslik: string) => screen.getByText(baslik).closest("tr") as HTMLElement;
const menu = async (dosyaAdi: string, madde: string) => {
  fireEvent.click(screen.getByRole("button", { name: `${dosyaAdi} işlemleri` }));
  await act(async () => {
    fireEvent.click(await screen.findByRole("menuitem", { name: madde }));
  });
};

describe("Belgeler", () => {
  it("not connected: says so, nothing is invented", () => {
    ac(sahteOturum());
    expect(screen.getByText(/Önce büro kayıtlarına bağlanın/)).toBeTruthy();
  });

  it("an empty connected list says what to do", async () => {
    const t = sahteOturum();
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    ac(t);
    expect(await screen.findByText("Henüz belge yok")).toBeTruthy();
    expect(screen.getByText(/üstteki “\+ Yeni”/, { selector: "p" })).toBeTruthy();
  });

  it("two lines per row: the document's own title, then dosya · v1 · day, and the count says how many", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    // 2.21: the version is the grey line under the title; the dosya and the day have their own columns of the row
    expect(satir("Cevap").querySelector(".iki-satir-alt")?.textContent ?? "").toMatch(/1\. sürüm/);
    expect(satir("Cevap").textContent).toMatch(/D-0001.*\d{2}\.\d{2}\.\d{4}/);
    expect(satir("İhtarname").textContent).toMatch(/Dosyasız.*\d{2}\.\d{2}\.\d{4}/);
    expect(screen.getByRole("status").textContent).toBe("2 belge");
  });

  it("the search folds Turkish letters and the address keeps it", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    fireEvent.change(screen.getByLabelText("Belge ara"), { target: { value: "IHTARNAME" } });
    await waitFor(() => expect(screen.queryByText("Cevap")).toBeNull());
    expect(screen.getByText("İhtarname")).toBeTruthy();
    expect(location.hash).toBe("#belgeler?ara=IHTARNAME");
  });

  it("a saved view chip narrows the list, and Tümü brings it back", async () => {
    const t = await hazir();
    taslakMetinden("Yeni taslak", "Sayın Mahkeme", "2026-11-23T07:00:00Z", "AY", "D-0001");
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    fireEvent.click(screen.getByRole("button", { name: /^Kaydedilmemiş \d/ }));
    expect(screen.getByText("Yeni taslak")).toBeTruthy();
    expect(screen.queryByText("Cevap")).toBeNull();
    expect(location.hash).toBe("#belgeler?gor=kaydedilmedi");
    fireEvent.click(screen.getByRole("button", { name: /^Drive’da \d/ }));
    expect(screen.getByText("Cevap")).toBeTruthy();
    expect(screen.queryByText("Yeni taslak")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Tümü \d/ }));
    expect(screen.getByText("Yeni taslak")).toBeTruthy();
  });

  it("a filter is chosen in the Filtre panel, shows as a chip, and the chip removes it", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
    const panel = screen.getByRole("dialog", { name: "Filtre" });
    // only the groups the data has: no kanal yet, but tür, dosya and yazan
    expect(within(panel).getByText("Tür")).toBeTruthy();
    expect(within(panel).queryByText("Kanal")).toBeNull();
    fireEvent.click(within(panel).getByLabelText("ihtarname"));
    expect(screen.queryByText("Cevap")).toBeNull();
    expect(screen.getByText("İhtarname")).toBeTruthy();
    expect(location.hash).toBe("#belgeler?tur=ihtarname");
    fireEvent.click(within(panel).getByRole("button", { name: "Kapat" }));
    fireEvent.click(screen.getByRole("button", { name: "Tür: ihtarname süzgecini kaldır" }));
    expect(screen.getByText("Cevap")).toBeTruthy();
  });

  it("the sort by name puts the rows in Turkish order", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    fireEvent.click(screen.getByRole("button", { name: /^Sırala/ }));
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Ada göre" }));
    const adlar = [...document.querySelectorAll("table.bl-tablo .bl-tablo-ad")].map((x) => x.textContent);
    expect(adlar).toEqual(["Cevap", "İhtarname"]);
  });

  it("the three states carry the Belge window's chip: unsaved warns, Drive'da has its version, Sunuldu has channel and day", async () => {
    const t = await hazir();
    taslakMetinden("Yeni taslak", "Sayın Mahkeme", "2026-11-23T07:00:00Z", "AY", "D-0001");
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    const taslak = within(satir("Yeni taslak")).getAllByText("Taslak · kaydedilmedi")[0] as HTMLElement;
    // 2.21: the state is a soft pill with a dot (blue for a draft); a narrow table repeats it under the name, so the first one is looked at
    expect(taslak.closest(".rozet")?.className).toContain("tn-blue");
    // point 9: "Drive'da" on every row says nothing; only the rows that differ carry a mark (the version stays in the meta line)
    expect(within(satir("Cevap")).queryByText("Drive'da · v1")).toBeNull();
    expect(satir("Cevap").textContent).toContain("1. sürüm");
    await menu("Cevap v1.docx", "Sunuldu olarak işaretle");
    const f = await screen.findByRole("dialog", { name: "Sunuldu olarak işaretle" });
    fireEvent.change(within(f).getByLabelText("Kanal"), { target: { value: "UYAP" } });
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "İşaretle" }));
    });
    await waitFor(() => expect(satirlar(t).some((r) => r.includes("Gönderildi"))).toBe(true));
    await waitFor(() => expect(within(satir("Cevap")).getAllByText("Sunuldu · UYAP · 23.11.2026")[0]?.closest(".rozet")?.className).toContain("tn-green"));
    // a sunuldu record's own removal stays closed
    fireEvent.click(screen.getByRole("button", { name: "Cevap v1.docx işlemleri" }));
    expect(await screen.findByRole("menuitem", { name: "Bilgisini düzelt" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Sil" })).toBeNull();
  });

  it("this session's unsaved drafts come first under their own heading with the reminder, and a row opens the document", async () => {
    const t = await hazir();
    const taslak = taslakMetinden("Cevap dilekçesi", "Sayın Mahkeme\n\nCevap metni", "2026-11-23T07:00:00Z", "AY", "D-0001");
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    const grup = screen.getByRole("region", { name: "Kaydedilmemiş taslaklar" });
    expect(within(grup).getByText("Cevap dilekçesi")).toBeTruthy();
    expect(grup.textContent).toContain("Dosyaya bağlı olanlar büro kayıtlarında da durur; ötekiler yalnız bu bilgisayarda");
    const hepsi = [...document.querySelectorAll("table.bl-tablo .bl-tablo-ad")].map((x) => x.textContent);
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
    // the one "+ Yeni" of the screen opens the window on Belge (2.26: the second "Yeni belge" button is gone)
    expect(screen.queryByRole("button", { name: "Yeni belge" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Yeni" })[0] as HTMLElement);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Belge" }));
    expect(await screen.findByRole("dialog", { name: "Yeni belge" })).toBeTruthy();
  });

  it("a saved row opens the preview pane inside the program: title, meta, state and the buttons; a draft still opens the Belge window", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    expect(satir("Cevap").querySelector("a.bl-tablo-ad")).toBeNull();
    fireEvent.click(satir("Cevap").querySelector("button.bl-tablo-ad") as HTMLElement);
    const pano = await screen.findByRole("dialog", { name: "Cevap" });
    expect(within(pano).getByRole("heading", { name: "Cevap" })).toBeTruthy();
    expect(pano.textContent).toContain("D-0001");
    expect(pano.textContent).toContain("v1");
    expect(within(pano).getByText("Drive'da · v1")).toBeTruthy();
    const drive = within(pano).getByRole("link", { name: "Drive’da aç" }) as HTMLAnchorElement;
    expect(drive.href).toBe("https://drive.google.com/file/d/drv-1/view");
    expect(drive.target).toBe("_blank");
    expect(within(pano).getByRole("button", { name: "Asistan’a ver" })).toBeTruthy();
    expect(within(pano).getByRole("button", { name: "Sunuldu olarak işaretle" })).toBeTruthy();
    // the row's own menu still offers Drive'da aç
    fireEvent.click(screen.getByRole("button", { name: "Cevap v1.docx işlemleri" }));
    expect(await screen.findByRole("menuitem", { name: "Drive’da aç" })).toBeTruthy();
    fireEvent.click(within(pano).getByRole("button", { name: "Pencereyi kapat" }));
    expect(screen.queryByRole("dialog", { name: "Cevap" })).toBeNull();
  });

  it("Escape closes the preview window, and its facts are the kit's key/value list", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    fireEvent.click(satir("Cevap").querySelector("button.bl-tablo-ad") as HTMLElement);
    const pano = await screen.findByRole("dialog", { name: "Cevap" });
    expect(pano.querySelector("dl.kv")?.textContent).toContain("Dosya"); // 19-F1 point 9: no "Dosya adı" row repeating the title
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Cevap" })).toBeNull();
  });

  it("the preview's Sunuldu olarak işaretle opens the same window as the row menu", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    fireEvent.click(satir("Cevap").querySelector("button.bl-tablo-ad") as HTMLElement);
    const pano = await screen.findByRole("dialog", { name: "Cevap" });
    fireEvent.click(within(pano).getByRole("button", { name: "Sunuldu olarak işaretle" }));
    expect(await screen.findByRole("dialog", { name: "Sunuldu olarak işaretle" })).toBeTruthy();
  });

  it("a view chip is drawn only when it would change the list, with its count", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    // two saved rows, both on Drive and both this week: Drive'da and Bu hafta would change nothing, Sunuldu and Kaydedilmemiş find nothing
    const chipler = () => [...(screen.getAllByRole("group", { name: "Görünümler" })[0] as HTMLElement).querySelectorAll("button")].map((x) => x.textContent);
    // with only "Tümü" there is nothing to tell apart: no chip row at all
    expect(screen.queryByRole("group", { name: "Görünümler" })).toBeNull();
    taslakMetinden("Yeni taslak", "Metin", "2026-11-23T07:00:00Z", "AY", "D-0001");
    await waitFor(() => expect(chipler().some((x) => /^Kaydedilmemiş 1$/.test(x ?? ""))).toBe(true));
    expect(chipler().some((x) => /^Drive’da 2$/.test(x ?? ""))).toBe(true);
  });

  it("“Sil” removes a saved document from the list, says what stays, and keeps the removal in the log", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    await menu("Cevap v1.docx", "Sil");
    const f = await screen.findByRole("dialog", { name: "Belgeyi sil" });
    expect(f.textContent).toContain("Drive’daki dosyaya dokunulmaz");
    expect(f.textContent).toContain("Geri al");
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Sil" }));
    });
    await waitFor(() => expect(screen.queryByText("Cevap")).toBeNull());
    expect(screen.getByText("İhtarname")).toBeTruthy();
    expect(JSON.stringify(t.sheets.hucreler(SAHTE_DOSYA.uygulama ?? "", "SİLİNENLER"))).toContain("BK-");
    await act(async () => {
      fireEvent.click(within(screen.getByRole("status", { name: "Komut sonucu" })).getByRole("button", { name: "Geri al" }));
    });
    await waitFor(() => expect(screen.getByText("Cevap")).toBeTruthy());
  });

  it("an unsaved draft is deleted from its row only after a question", async () => {
    const t = await hazir();
    taslakMetinden("Yeni taslak", "Metin", "2026-11-23T07:00:00Z", "AY", "D-0001");
    ac(t);
    await waitFor(() => expect(screen.getByText("Yeni taslak")).toBeTruthy());
    await menu("Yeni taslak", "Taslağı sil");
    const f = await screen.findByRole("dialog", { name: "Taslağı sil" });
    expect(f.textContent).toContain("geri alınamaz");
    expect(within(f).getByRole("button", { name: "Sil" }).className).toBe("btn danger dolu");
    fireEvent.click(within(f).getByRole("button", { name: "Vazgeç" }));
    expect(screen.getByText("Yeni taslak")).toBeTruthy();
    await menu("Yeni taslak", "Taslağı sil");
    await act(async () => {
      fireEvent.click(within(await screen.findByRole("dialog", { name: "Taslağı sil" })).getByRole("button", { name: "Sil" }));
    });
    await waitFor(() => expect(screen.queryByText("Yeni taslak")).toBeNull());
    expect(screen.getByText("Cevap")).toBeTruthy();
  });

  it("the preview of a saved document has “Sil” too, and closes once it is done", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    fireEvent.click(screen.getByRole("button", { name: "Cevap" }));
    const pano = await screen.findByRole("dialog", { name: /Cevap/ });
    fireEvent.click(within(pano).getByRole("button", { name: "Sil" }));
    const f = await screen.findByRole("dialog", { name: "Belgeyi sil" });
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Sil" }));
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByText("Cevap")).toBeNull();
  });

  it("the info of a row is corrected from its menu", async () => {
    const t = await hazir();
    ac(t);
    await waitFor(() => expect(document.body.textContent).toContain("D-0001"));
    await menu("İhtarname v1.pdf", "Bilgisini düzelt");
    const f = await screen.findByRole("dialog", { name: "Belge bilgisini düzelt" });
    fireEvent.change(within(f).getByLabelText("Yeni değer"), { target: { value: "İhtarname v2.pdf" } });
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Bilgiyi kaydet" }));
    });
    await waitFor(() => expect(satirlar(t).some((r) => r.includes("İhtarname v2.pdf"))).toBe(true));
  });
});
