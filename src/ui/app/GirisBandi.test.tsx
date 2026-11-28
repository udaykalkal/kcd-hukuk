// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Oturum } from "../../oturum/oturum";
import { sahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "../kancalar";
import { GirisBandi } from "./GirisBandi";

afterEach(cleanup);

function ac(cevap: Awaited<ReturnType<Oturum["girisDenetle"]>>, bitti: boolean) {
  const t = sahteOturum();
  const durum = { ...t.oturum.al(), girisGerekli: bitti };
  let acildi = 0;
  const oturum: Oturum = { ...t.oturum, al: () => durum, girisDenetle: async () => cevap };
  render(
    <OturumSaglayici oturum={oturum}>
      <GirisBandi yenidenAc={() => void (acildi += 1)} />
    </OturumSaglayici>,
  );
  return () => acildi;
}

describe("the sign-in ran out", () => {
  it("shows nothing while the sign-in is fine", () => {
    ac("tamam", false);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says the text is kept, offers a second tab, and says when no sign-in is seen yet", async () => {
    ac("giris_yok", true);
    const bant = screen.getByRole("alert");
    expect(bant.textContent).toContain("Yazdıklarınız bu sayfada duruyor");
    const bag = screen.getByRole("link", { name: "Yeni sekmede giriş yap" });
    expect(bag.getAttribute("target")).toBe("_blank");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Giriş yaptım" }));
    });
    expect(bant.textContent).toContain("Henüz giriş görünmüyor");
  });

  it("another account: nothing is written, and the page can be opened again", async () => {
    const acildi = ac("baska_kisi", true);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Giriş yaptım" }));
    });
    expect(screen.getByRole("alert").textContent).toContain("Başka bir hesapla giriş yapıldı");
    fireEvent.click(screen.getByRole("button", { name: "Sayfayı yeniden aç" }));
    expect(acildi()).toBe(1);
  });
});
