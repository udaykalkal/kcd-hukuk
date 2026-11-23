import { describe, expect, it } from "vitest";
import { AYH_KLASOR, KCD_KLASOR } from "./sinir";
import { bellekDefter, geriAl, hucreYaz } from "./kopya";
import { driveKaydet, postaCop, postaGonder, postaTaslagi, takvimKuyruk, takvimOneri } from "./sonra";

function defter() {
  return bellekDefter(false, [
    { kayit: "X-0001", hucre: { sorumlu: "A", sonGun: "01.01.2026", tahsilat: "1,00", izgara: "1,00", ozet: "", konu: "", esas: "2026/1" }, bilinmeyen: { not: "durur" } },
    { kayit: "X-0002", hucre: { esas: "2026/1" } },
  ]);
}

describe("kopya yazısı", () => {
  it("writes on a copy and reads the cell back", () => {
    const d = defter();
    const yanit = hucreYaz(d, "A", "k1", "X-0001", "sorumlu", "B");
    expect(yanit).toMatchObject({ durum: "yazildi", deger: "B" });
    expect(d.oku("X-0001", "sorumlu")).toBe("B");
    expect(d.bilinmeyen("X-0001", "not")).toBe("durur");
    expect(d.satirSayisi()).toBe(2);
  });

  it("writes nothing when the cell changed, and refuses the live file", () => {
    const d = defter();
    d.yaz("X-0001", "sorumlu", "C");
    expect(hucreYaz(d, "A", "k2", "X-0001", "sorumlu", "B").durum).toBe("cakisma");
    expect(d.oku("X-0001", "sorumlu")).toBe("C");
    const canli = bellekDefter(true, [{ kayit: "X-0001", hucre: { sorumlu: "A" } }]);
    expect(hucreYaz(canli, "A", "k3", "X-0001", "sorumlu", "B")).toMatchObject({ durum: "reddedildi", kod: "canli_defter" });
    expect(canli.oku("X-0001", "sorumlu")).toBe("A");
  });

  it("applies the same command once and can undo", () => {
    const d = defter();
    hucreYaz(d, "A", "k4", "X-0001", "sorumlu", "B");
    hucreYaz(d, "A", "k4", "X-0001", "sorumlu", "B");
    expect(d.oku("X-0001", "sorumlu")).toBe("B");
    expect(geriAl(d, "k4", "X-0001", "sorumlu", "B", "A")).toMatchObject({ durum: "yazildi", deger: "A" });
  });

  it("refuses an 11-digit identity in a cell", () => {
    const d = defter();
    expect(hucreYaz(d, "A", "k5", "X-0001", "sorumlu", "10000000001").durum).toBe("reddedildi");
    expect(d.oku("X-0001", "sorumlu")).toBe("A");
  });
});

describe("takvim, posta, drive kopyası", () => {
  it("queues a calendar event only after the sheet write and keeps a move as a proposal", () => {
    const oneri = takvimOneri("tasindi", "E-0001");
    expect(oneri.uygulandi).toBe(false);
    expect(takvimKuyruk(false, "E-0001", "Duruşma").durum).toBe("reddedildi");
    expect(takvimKuyruk(true, "E-0001", "Duruşma")).toMatchObject({ durum: "kuyrukta", kayit: "E-0001" });
  });

  it("keeps mail as a draft and refuses send and trash", () => {
    expect(postaTaslagi("Konu", "Metin").tur).toBe("taslak");
    expect(postaGonder().durum).toBe("reddedildi");
    expect(postaCop().durum).toBe("reddedildi");
  });

  it("refuses AYH, a bare folder, and a stale revision, and names a new file with the kayıt no", () => {
    expect(driveKaydet({ sayfaYazildi: false, klasorId: "alt", ebeveyn: [KCD_KLASOR], kayitNo: "D-0001", yeni: true, revizyon: "", okunanRevizyon: "" }).durum).toBe("reddedildi");
    expect(driveKaydet({ sayfaYazildi: true, klasorId: "alt", ebeveyn: [AYH_KLASOR], kayitNo: "D-0001", yeni: true, revizyon: "", okunanRevizyon: "" }).neden).toBe("ayh");
    expect(driveKaydet({ sayfaYazildi: true, klasorId: "alt", ebeveyn: [KCD_KLASOR], kayitNo: "D-0001", yeni: false, revizyon: "2", okunanRevizyon: "1" }).neden).toBe("revizyon");
    expect(driveKaydet({ sayfaYazildi: true, klasorId: "alt", ebeveyn: [KCD_KLASOR], kayitNo: "D-0001", yeni: true, revizyon: "", okunanRevizyon: "" })).toEqual({ durum: "yazildi", ad: "D-0001.pdf" });
  });
});
