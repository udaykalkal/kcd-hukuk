// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MaliGirdi } from "../../../alan/mali/tip";
import type { MuvekkilMalisi } from "../../../oturum/maliVeri";
import { GenelSekmesi } from "./MuvekkilGenel";
import { maliOzetleri } from "./MuvekkilMaliVeri";
import { muvekkilOzeti } from "./MuvekkilVeri";

afterEach(cleanup);

const girdi: MaliGirdi = { tahsilatlar: [], anlasmalar: [], taksitler: [], masraflar: [], muvekkiller: [{ no: "M-0001", ad: "Kurgu Ltd", buro: [], sorumlu: "" }], dosyalar: [] };
const mali = {
  girdi,
  tahsilEdilen: 0,
  bekleyen: 0,
  anlasmalar: [{ kayitNo: "A-0001", muvekkilNo: "M-0001", tur: "Dosya", tutar: 2000000, dosya: "D-0001", odenenOran: 0, taksitler: [{ no: "1", vade: "2026-10-01", tutar: 1000000, durum: "Gecikti", tahsilat: "" }] }],
  tahsilatlar: [],
  masraf: { satirlar: [], bakiye: 0, avans: 0, gider: 0 },
  ekstre: { ozet: null, tahsilat: [], gider: [], avans: [] },
} as unknown as MuvekkilMalisi;

describe("Müvekkil › Genel: colour jobs (U10)", () => {
  it("the overdue-instalment amount is plain ink, not coloured", () => {
    render(<GenelSekmesi ozet={muvekkilOzeti(null, "M-0001", "2026-11-23")} mali={mali} ozetleri={maliOzetleri(girdi, "M-0001", "2026-11-23")} simdi={new Date("2026-11-23T12:00:00Z")} onSekme={() => undefined} />);
    const dd = screen.getByText("Vadesi geçen taksit").closest("div") as HTMLElement;
    expect(dd.textContent).toContain("1 taksit");
    expect(dd.querySelector(".mali-eksi")).toBeNull();
  });
});
