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

  it("lists the eleven kinds under three group tabs, one row of equal tiles each, none greyed out (a kind is listed only when its form works)", async () => {
    const t = await hazir();
    menu(t);
    const sekmeler = within(screen.getByRole("tablist", { name: "Ne eklenecek" })).getAllByRole("tab");
    expect(sekmeler.map((b) => b.textContent)).toEqual(["Takvim", "Para", "Kayıt"]);
    const tum: string[] = [];
    for (const sekme of sekmeler) {
      fireEvent.click(sekme);
      const kutular = within(screen.getByRole("group", { name: sekme.textContent ?? "" })).getAllByRole("button") as HTMLButtonElement[];
      expect(kutular.some((k) => k.disabled)).toBe(false);
      tum.push(...kutular.map((k) => k.textContent ?? ""));
    }
    expect(tum).toEqual(["Duruşma", "Süre", "Görev", "Toplantı", "Tahsilat", "Masraf", "Not", "Tebligat", "Belge", "Dosya", "Müvekkil"]);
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
