// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MaliGirdi, TahsilatGirdi } from "../../../alan/mali/tip";
import { MaliOzetUst, type OzetUyarilari } from "./MaliOzetUst";

afterEach(() => cleanup());

const t = (dosyaNo: string): TahsilatGirdi => ({ kayitNo: `T-${dosyaNo || "x"}`, tarih: "2026-03-10", ay: "", muvekkilNo: "M-0001", muvekkil: "Kurgu Ltd", dosyaNo, net: 1000000, brut: 1000000, kdv: null, stopaj: null, paraBirimi: "TRY", doviz: null, dovizBrut: null, esmm: "", durum: "Geçerli", sorumlu: "", aciklama: "" });
const girdi = (...l: TahsilatGirdi[]): MaliGirdi => ({ tahsilatlar: l, anlasmalar: [], taksitler: [], masraflar: [], muvekkiller: [], dosyalar: [] });
const uyari: OzetUyarilari = { gelirEs: 0, masrafEs: 0, gelirAdres: "#", masrafAdres: "#", tarihsiz: 0, sayilmayan: 0, ac: () => () => undefined };
const ciz = (g: MaliGirdi) => render(<MaliOzetUst girdi={g} secenek={{ simdi: "2026-11-23" }} donem="buYil" anlasmalar={[]} uyarilar={uyari} secili={null} onAy={() => undefined} onNet={() => undefined} />);

describe("2.22 Mali banner of unlinked records", () => {
  it("with no unlinked record nothing is drawn and the chart card takes the full width", () => {
    ciz(girdi(t("D-0001")));
    expect(screen.queryByRole("button", { name: /dosyaya bağlanmamış/ })).toBeNull();
    expect(document.querySelector(".mali-b-serit")).toBeNull();
    expect(document.querySelector(".mali-b")?.className).toContain("sagsiz");
  });
  it("with one unlinked record the line says '1 kayıt dosyaya bağlanmamış · Gözden geçir ›'", () => {
    ciz(girdi(t("D-0001"), t("")));
    expect(screen.getByRole("button", { name: /^1\ kayıt\ dosyaya\ bağlanmamış\s*·\s*Gözden\ geçir\ ›$/ })).toBeTruthy();
  });
});

describe("2.22 the banner never hides a notice", () => {
  const dd = (o: Partial<OzetUyarilari>) => ({ ...uyari, ...o });
  const goster = (g: MaliGirdi, u: OzetUyarilari) => render(<MaliOzetUst girdi={g} secenek={{ simdi: "2026-11-23" }} donem="buYil" anlasmalar={[]} uyarilar={u} secili={null} onAy={() => undefined} onNet={() => undefined} />);
  it("a period with no unlinked record but one undated record still draws the line, naming it", () => {
    goster(girdi(t("D-0001")), dd({ tarihsiz: 1 }));
    expect(screen.getByRole("button", { name: /^1\ kayıtta\ tarih\ okunamadı\s*·\s*Gözden\ geçir\ ›$/ })).toBeTruthy();
  });
  it("names the biggest item first, then counts the rest", () => {
    goster(girdi(t(""), t(""), t("D-0001")), dd({ tarihsiz: 1, sayilmayan: 1, gelirEs: 1 }));
    expect(screen.getByRole("button", { name: /^2\ kayıt\ dosyaya\ bağlanmamış\s*·\s*3\ uyarı\ daha\s*·\s*Gözden\ geçir\ ›$/ })).toBeTruthy();
  });
  it("the window lists the link lines even with no unlinked record", () => {
    goster(girdi(t("D-0001")), dd({ tarihsiz: 4, sayilmayan: 2 }));
    fireEvent.click(screen.getByRole("button", { name: /^4\ kayıtta\ tarih\ okunamadı\s*·\s*1\ uyarı\ daha\s*·\s*Gözden\ geçir\ ›$/ }));
    expect(screen.getByRole("button", { name: "4 kayıtta tarih okunamadı" })).toBeTruthy();
    expect(screen.queryByText(/Makbuz takibi|e-SMM/)).toBeNull(); // 2.22.2: the office does not use it
    expect(screen.getByRole("button", { name: "2 kayıt sayılmıyor" })).toBeTruthy();
  });
});
