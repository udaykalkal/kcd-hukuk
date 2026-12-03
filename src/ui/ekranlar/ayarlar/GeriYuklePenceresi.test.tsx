// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { bakimYaz } from "../../../cekirdek/bakim";
import { kur } from "../../../oturum/sahteKur";
import { yedekSahte } from "../../../oturum/sahteYedek";
import { OturumSaglayici } from "../../kancalar";
import { GeriYuklePenceresi } from "./GeriYuklePenceresi";

afterEach(() => {
  cleanup();
  bakimYaz(false);
});

const saat = () => new Date("2026-11-23T07:00:00Z");
const DOSYA = { id: "y1", ad: "KCD Yedek 2026-11-22.zip", bayt: 51_200, durum: "tamam" as const, zaman: null, fazla: false };

async function ac(yonetici: boolean) {
  const kapi = yedekSahte({ saat, dosyalar: [DOSYA] });
  kapi.onceAlinamaz = true;
  const k = await kur({}, undefined, { yonetici, yedek: kapi });
  render(<OturumSaglayici oturum={k.o}><GeriYuklePenceresi kapi={kapi} dosya={DOSYA} onBitti={async () => undefined} onKapat={() => undefined} /></OturumSaglayici>);
  const pencere = within(screen.getByRole("dialog", { name: "Yedeği geri yükle" }));
  fireEvent.change(pencere.getByLabelText(/yedeğin gününü yazın/), { target: { value: "22.11.2026" } });
  fireEvent.click(pencere.getByRole("button", { name: "Geri yükle" }));
  return { kapi, pencere };
}

describe("16-U-14: the restore window says when it cannot take a safety copy first", () => {
  it("the code shows a plain warning and, for an administrator, one extra button; the second press repeats the request with onceYedeksiz", async () => {
    const { kapi, pencere } = await ac(true);
    const uyari = await pencere.findByRole("alert");
    expect(uyari.textContent).toContain("Geri yüklemeden önce güvenlik kopyası alınamadı.");
    expect(uyari.textContent).toContain("Yine de geri yüklerseniz bugünkü veriler yedeksiz kalır");
    expect(kapi.cagri).toEqual(["geri:y1:KCD Yedek 2026-11-22.zip"]);
    fireEvent.click(pencere.getByRole("button", { name: "Önce yedek almadan geri yükle" }));
    await waitFor(() => expect(pencere.getByRole("status").textContent).toContain("Geri yüklendi"));
    expect(kapi.cagri).toEqual(["geri:y1:KCD Yedek 2026-11-22.zip", "geri:y1:KCD Yedek 2026-11-22.zip:onceYedeksiz"]);
    expect(pencere.getByRole("status").textContent).not.toContain("yedekte duruyor");
    expect(pencere.queryByRole("button", { name: "Önce yedek almadan geri yükle" })).toBeNull();
  });

  it("anyone who is not an administrator sees the warning and no second button", async () => {
    const { kapi, pencere } = await ac(false);
    await pencere.findByRole("alert");
    expect(pencere.queryByRole("button", { name: "Önce yedek almadan geri yükle" })).toBeNull();
    expect(kapi.cagri).toHaveLength(1);
  });

  it("any other refusal shows no second button", async () => {
    const kapi = yedekSahte({ saat, dosyalar: [DOSYA] });
    kapi.hata.geriYukle = "yedek_bozuk";
    const k = await kur({}, undefined, { yonetici: true, yedek: kapi });
    render(<OturumSaglayici oturum={k.o}><GeriYuklePenceresi kapi={kapi} dosya={DOSYA} onBitti={async () => undefined} onKapat={() => undefined} /></OturumSaglayici>);
    const pencere = within(screen.getByRole("dialog", { name: "Yedeği geri yükle" }));
    fireEvent.change(pencere.getByLabelText(/yedeğin gününü yazın/), { target: { value: "22.11.2026" } });
    fireEvent.click(pencere.getByRole("button", { name: "Geri yükle" }));
    await pencere.findByRole("alert");
    expect(pencere.queryByRole("button", { name: "Önce yedek almadan geri yükle" })).toBeNull();
  });
});

describe("2.22 (D5): the restore window says the team list is kept when the backup has no active member", () => {
  it("shows the one quiet line where the restore is confirmed", async () => {
    const kapi = yedekSahte({ saat, dosyalar: [DOSYA] });
    const k = await kur({}, undefined, { yonetici: true, yedek: kapi });
    render(<OturumSaglayici oturum={k.o}><GeriYuklePenceresi kapi={kapi} dosya={DOSYA} onBitti={async () => undefined} onKapat={() => undefined} /></OturumSaglayici>);
    const pencere = within(screen.getByRole("dialog", { name: "Yedeği geri yükle" }));
    expect(pencere.getByText("Yedekteki ekip listesinde etkin kimse yoksa bugünkü ekip listesi korunur; kimse dışarıda kalmaz.")).toBeTruthy();
  });
});
