// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MaliGirdi, TahsilatGirdi } from "../../../alan/mali/tip";
import { MaliOzetUst, type OzetUyarilari } from "./MaliOzetUst";

afterEach(() => cleanup());

const t = (dosyaNo: string): TahsilatGirdi => ({ kayitNo: `T-${dosyaNo || "x"}`, tarih: "2026-03-10", ay: "", muvekkilNo: "M-0001", muvekkil: "Kurgu Ltd", dosyaNo, net: 1000000, brut: 1000000, kdv: null, stopaj: null, paraBirimi: "TRY", doviz: null, dovizBrut: null, esmm: "", durum: "Geçerli", sorumlu: "", aciklama: "" });
const girdi = (...l: TahsilatGirdi[]): MaliGirdi => ({ tahsilatlar: l, anlasmalar: [], taksitler: [], masraflar: [], muvekkiller: [], dosyalar: [] });
const uyari: OzetUyarilari = { gelirEs: 0, masrafEs: 0, gelirAdres: "#", masrafAdres: "#", tarihsiz: 0, makbuz: 0, sayilmayan: 0, ac: () => () => undefined };
const ciz = (g: MaliGirdi) => render(<MaliOzetUst girdi={g} secenek={{ simdi: "2026-11-23" }} donem="buYil" anlasmalar={[]} uyarilar={uyari} secili={null} onAy={() => undefined} onBagla={() => undefined} onNet={() => undefined} />);

describe("2.22 Mali banner of unlinked records", () => {
  it("with no unlinked record nothing is drawn and the chart card takes the full width", () => {
    ciz(girdi(t("D-0001")));
    expect(screen.queryByRole("button", { name: /dosyaya bağlanmamış/ })).toBeNull();
    expect(document.querySelector(".mali-b-serit")).toBeNull();
    expect(document.querySelector(".mali-b")?.className).toContain("sagsiz");
  });
  it("with one unlinked record the line says '1 kayıt dosyaya bağlanmamış · Gözden geçir ›'", () => {
    ciz(girdi(t("D-0001"), t("")));
    expect(screen.getByRole("button", { name: "1 kayıt dosyaya bağlanmamış · Gözden geçir ›" })).toBeTruthy();
  });
});
