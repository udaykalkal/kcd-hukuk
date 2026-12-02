// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { YeniMenu } from "./YeniMenu";

afterEach(cleanup);

async function hazir(kisi = true): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  if (kisi) await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

function menu(t: SahteOturum, kapat = () => undefined, baslangic = "") {
  return render(
    <OturumSaglayici oturum={t.oturum}>
      <YeniMenu acik baslangic={baslangic} onKapat={kapat} />
    </OturumSaglayici>,
  );
}

describe("Yeni", () => {
  it("is a window with its title and a close button", async () => {
    const t = await hazir();
    let kapandi = 0;
    menu(t, () => { kapandi += 1; }, "Dosya");
    const pencere = screen.getByRole("dialog", { name: "Yeni" });
    expect(within(pencere).getByRole("heading", { name: "Yeni" })).toBeTruthy();
    expect(pencere.className).toContain("pencere");
    fireEvent.click(within(pencere).getByRole("button", { name: "Pencereyi kapat" }));
    expect(kapandi).toBe(1);
  });

  it("19-DS-07: with no kind given, all twelve kinds (19-SB-03: Anlaşma beside Tahsilat and Masraf) are visible at once under three small headings, none greyed out, and no tabs (replaces the three group tabs)", async () => {
    const t = await hazir();
    menu(t);
    const izgara = screen.getByRole("group", { name: "Ne eklenecek" });
    expect(screen.queryByRole("tab")).toBeNull();
    const gruplar = within(izgara).getAllByRole("region").map((g) => ({ ad: g.getAttribute("aria-label"), kutular: within(g).getAllByRole("button") as HTMLButtonElement[] }));
    expect(gruplar.map((g) => g.ad)).toEqual(["Takvim", "Para", "Kayıt"]);
    expect(gruplar.map((g) => g.kutular.map((k) => k.textContent))).toEqual([
      ["Duruşma", "Süre", "Görev", "Toplantı"],
      ["Tahsilat", "Masraf", "Anlaşma"],
      ["Not", "Tebligat", "Belge", "Dosya", "Müvekkil"],
    ]);
    expect(within(izgara).getAllByRole("button")).toHaveLength(12);
    expect(within(izgara).getAllByRole("button").some((k) => (k as HTMLButtonElement).disabled)).toBe(false);
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("19-DS-07: one press on a tile shows that kind's form; 'Türü değiştir' brings the grid back", async () => {
    const t = await hazir();
    menu(t);
    fireEvent.click(screen.getByRole("button", { name: "Masraf" }));
    expect(screen.getByRole("form", { name: "Masraf ekle" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Ne eklenecek" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Türü değiştir" }));
    expect(screen.getByRole("group", { name: "Ne eklenecek" })).toBeTruthy();
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("F02: a record that only waits is never announced as added", async () => {
    const t = await hazir();
    const g = menu(t, () => undefined, "Müvekkil");
    t.hava.yazHatasi = true;
    const f = screen.getByRole("form", { name: "Yeni müvekkil" });
    fireEvent.change(within(f).getByLabelText("Ad / unvan"), { target: { value: "Mavi Gıda A.Ş." } });
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Müvekkili kaydet" }));
    });
    await waitFor(() => expect(t.oturum.al().bekleyen).toHaveLength(1));
    g.rerender(
      <OturumSaglayici oturum={t.oturum}>
        <YeniMenu acik={false} baslangic="" onKapat={() => undefined} />
      </OturumSaglayici>,
    );
    expect(document.body.textContent).toContain("Müvekkil henüz kaydedilmedi");
    expect(document.body.textContent).not.toMatch(/eklendi\./);
  });

  it("writes nothing and shows no form until a person is chosen", async () => {
    const t = await hazir(false);
    menu(t, () => undefined, "Dosya");
    expect(screen.getByRole("status").textContent).toContain("adınızı seçin");
    expect(screen.queryByRole("form", { name: "Yeni dosya" })).toBeNull();
  });

  it("Yeni müvekkil reaches its row with the next M- number and closes", async () => {
    const t = await hazir();
    let kapandi = false;
    menu(t, () => void (kapandi = true), "Müvekkil");
    const f = screen.getByRole("form", { name: "Yeni müvekkil" });
    fireEvent.change(within(f).getByLabelText("Ad / unvan"), { target: { value: "Mavi Gıda A.Ş." } });
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Müvekkili kaydet" }));
    });
    await waitFor(() => expect(kapandi).toBe(true));
    const m = t.sheets.hucreler(SAHTE_DOSYA.muvekkil ?? "", "MÜVEKKİLLER");
    expect(m[2]?.slice(0, 2)).toEqual(["M-0289", "Mavi Gıda A.Ş."]);
  });

  it("Yeni dosya reaches its row; the same court and esas again asks for a typed confirmation", async () => {
    const t = await hazir();
    menu(t, () => undefined, "Dosya");
    const f = screen.getByRole("form", { name: "Yeni dosya" });
    const doldur = () => {
      fireEvent.change(within(f).getByLabelText("Müvekkil"), { target: { value: "M-0001" } }); // the form starts on no client
      fireEvent.change(within(f).getByLabelText("Mahkeme"), { target: { value: "İst. 5. Asliye Ticaret" } });
      fireEvent.change(within(f).getByLabelText("Esas no"), { target: { value: "2026/77" } });
    };
    doldur();
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Dosyayı kaydet" }));
    });
    await waitFor(() => expect(t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR")[3]?.[0]).toBe("D-1140"));
    cleanup();
    menu(t, () => undefined, "Dosya");
    const g = screen.getByRole("form", { name: "Yeni dosya" });
    fireEvent.change(within(g).getByLabelText("Müvekkil"), { target: { value: "M-0001" } });
    fireEvent.change(within(g).getByLabelText("Mahkeme"), { target: { value: "İst. 5. Asliye Ticaret" } });
    fireEvent.change(within(g).getByLabelText("Esas no"), { target: { value: "2026/77" } });
    await act(async () => {
      fireEvent.click(within(g).getByRole("button", { name: "Dosyayı kaydet" }));
    });
    // the form also holds "Kaydedince bir tane daha ekle", so the confirmation is found by its words
    const kutu = await within(g).findByRole("checkbox", { name: /Yine de aç/ });
    expect((within(g).getByRole("button", { name: "Dosyayı kaydet" }) as HTMLButtonElement).disabled).toBe(true);
    expect(t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR")).toHaveLength(4);
    fireEvent.click(kutu);
    await act(async () => {
      fireEvent.click(within(g).getByRole("button", { name: "Dosyayı kaydet" }));
    });
    await waitFor(() => expect(t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR")[4]?.[0]).toBe("D-1141"));
  });
});

describe("19-DS-08: a form opened from a file shows the form", () => {
  it("Not from a dosya: no tiles, one line about the dosya, then the fields; the controls are counted", async () => {
    const t = await hazir();
    render(
      <OturumSaglayici oturum={t.oturum}>
        <YeniMenu acik baslangic="Not" baglam={{ dosya: "D-0001" }} onKapat={() => undefined} />
      </OturumSaglayici>,
    );
    const p = screen.getByRole("dialog", { name: "Yeni" });
    expect(screen.queryByRole("group", { name: "Ne eklenecek" })).toBeNull();
    expect(within(p).queryByRole("button", { name: "Türü değiştir" })).toBeNull();
    const satir = within(p).getByRole("region", { name: "Neyle ilgili?" });
    expect(satir.textContent).toMatch(/^Dosya: .*Değiştir$/);
    expect(within(satir).queryByRole("term")).toBeNull(); // no five-row card (Müvekkil / Mahkeme / Durum / Sorumlu / Sonraki duruşma)
    const kontroller = within(p).queryAllByRole("button").length + within(p).queryAllByRole("textbox").length + within(p).queryAllByRole("combobox").length + within(p).queryAllByRole("switch").length + within(p).queryAllByRole("checkbox").length;
    expect(kontroller).toBeLessThanOrEqual(6); // × · Değiştir · the words · "bir tane daha" · Vazgeç · Kaydet. The target is 5: the switch "bir tane daha" lives in ekranlar/ortak/FormAlt (not lane DS); see the evidence file
    expect(within(p).getByRole("form", { name: /not/i })).toBeTruthy();
  });
});
