import { describe, expect, it } from "vitest";
import { SEKME, baglam, hucreler, type Satir } from "../dosya/sahteDepo";
import { hataMetni } from "../../cekirdek/hata";
import type { KomutSonuc } from "../ortak";
import { kayitMuvekkileBagla } from "./komut";

const tahsilat: Satir[] = [
  { kayit: "T-0001", muvekkil: "Kurgu Holding", net: "1.000,00" },
  { kayit: "T-0002", muvekkil: "Kurgu Holding", net: "500,00" },
  { kayit: "T-0003", muvekkil: "", net: "50,00" },
  { kayit: "T-0004", muvekkil: "Eski Ad", muvekkilNo: "M-0009", net: "10,00", guncelleme: "22.11.2026 14:05 · SK" },
  { kayit: "T-0006", muvekkil: "Kurgu Holding", muvekkilNo: "M-0007", net: "20,00" },
  { kayit: "T-0005", muvekkil: "Silik", durum: "Silindi", net: "10,00" },
];
const ctx = () => baglam({ tahsilat, masraf: [{ kayit: "X-0001", muvekkil: "Kurgu Holding", gider: "100,00" }] });
const plan = (r: KomutSonuc) => {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
  return r;
};
const kod = (r: KomutSonuc) => (r.durum === "reddedildi" ? r.kod : "plan");
const g = (p: Partial<Parameters<typeof kayitMuvekkileBagla>[1]> = {}) => ({ komutId: "k", tur: "tahsilat" as const, kayitNolar: ["T-0001", "T-0002"], muvekkil: "M-0007", ...p });

describe("kayitMuvekkileBagla", () => {
  it("writes the müvekkil number of every row, keeps the typed name, and logs one line", () => {
    const r = plan(kayitMuvekkileBagla(ctx(), g()));
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0001").muvekkilNo).toEqual(["", "M-0007"]);
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0002").muvekkilNo).toEqual(["", "M-0007"]);
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0001").muvekkil).toBeUndefined();
    expect(r.etkinlik).toBe("Müvekkile bağlandı · 2 tahsilat → M-0007");
  });

  it("writes the name only into an empty MÜVEKKİL cell, and the dosya when one is given", () => {
    const r = plan(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0003"], dosya: "D-0118" })));
    const h = hucreler(r.plan, SEKME.tahsilat, "T-0003");
    expect(h.muvekkil?.[1]).toBe("Kurgu Ltd");
    expect(h.dosyaNo?.[1]).toBe("D-0118");
    expect(r.etkinlik).toBe("Müvekkile bağlandı · T-0003 → M-0007 · D-0118");
  });

  it("ties masraf rows through the masraf ledger", () => {
    const r = plan(kayitMuvekkileBagla(ctx(), g({ tur: "masraf", kayitNolar: ["X-0001"] })));
    expect(hucreler(r.plan, SEKME.masraf, "X-0001").muvekkilNo).toEqual(["", "M-0007"]);
  });

  it("refuses a dosya that is not the müvekkil's, a missing record, a removed row and an unknown müvekkil", () => {
    expect(kod(kayitMuvekkileBagla(ctx(), g({ dosya: "D-0118", muvekkil: "M-0009" })))).toBe("dosya_baska_muvekkilin");
    expect(kod(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-9999"] })))).toBe("kayit_yok");
    expect(kod(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0005"] })))).toBe("kayit_silinmis");
    expect(kod(kayitMuvekkileBagla(ctx(), g({ muvekkil: "M-4242" })))).toBe("muvekkil_yok");
    expect(kod(kayitMuvekkileBagla(ctx(), g({ kayitNolar: [] })))).toBe("kayit_yok");
  });

  it("refuses a closed masraf ledger", () => {
    expect(kod(kayitMuvekkileBagla(baglam({ masrafKapali: true, masraf: [{ kayit: "X-0001" }] }), g({ tur: "masraf", kayitNolar: ["X-0001"] })))).toBe("canli_defter");
  });

  it("unbinding needs a reason, clears the number and the dosya, and says so in the log", () => {
    expect(kod(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0004"], muvekkil: "" })))).toBe("neden_gerekli");
    const r = plan(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0004"], muvekkil: "", neden: "yanlış kişi" })));
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0004").muvekkilNo).toEqual(["M-0009", ""]);
    expect(r.etkinlik).toContain("Müvekkil bağı kaldırıldı");
    expect(r.etkinlik).toContain("yanlış kişi");
  });

  it("rows that another person already tied to the same müvekkil are done: nothing to write, and the notice names who", () => {
    const r = kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0004"], muvekkil: "M-0009" }));
    expect(r).toMatchObject({ durum: "reddedildi", kod: "az_once_baglanmis", p: { kim: "SK" } });
    // no name in the row's stamp: said plainly
    expect(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0006"] }))).toMatchObject({ kod: "az_once_baglanmis", p: { kim: "başka biri" } });
  });

  it("a group half tied to the same müvekkil writes only the rest", () => {
    const r = plan(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0006", "T-0001"] })));
    expect(r.plan.adimlar).toHaveLength(1);
    expect(hucreler(r.plan, SEKME.tahsilat, "T-0001").muvekkilNo).toEqual(["", "M-0007"]);
  });

  it("rows tied to ANOTHER müvekkil are never overwritten silently: refused with who and where, unless a change was asked for", () => {
    const r = kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0001", "T-0004"] }));
    expect(r).toMatchObject({ durum: "reddedildi", kod: "baska_muvekkile_bagli", p: { kim: "SK", kayitNo: "M-0009" } });
    expect(hataMetni("baska_muvekkile_bagli", { kim: "SK", kayitNo: "M-0009" })).toBe("Bu kayıtlar SK tarafından M-0009'e bağlanmış; listeyi yenileyin.");
    expect(hataMetni("az_once_baglanmis", { kim: "SK" })).toBe("Bu kayıtlar az önce SK tarafından bağlanmış.");
    const d = plan(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0004"], degistir: true })));
    expect(hucreler(d.plan, SEKME.tahsilat, "T-0004").muvekkilNo).toEqual(["M-0009", "M-0007"]);
  });

  it("a removal is not a tie and checks nothing of the kind", () => {
    expect(kod(kayitMuvekkileBagla(ctx(), g({ kayitNolar: ["T-0003"], muvekkil: "", neden: "x" })))).toBe("degisiklik_yok");
  });
});
