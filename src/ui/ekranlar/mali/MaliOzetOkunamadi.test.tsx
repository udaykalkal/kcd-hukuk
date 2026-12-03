// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { MaliGirdi } from "../../../alan/mali/tip";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { MaliOzet } from "./MaliOzet";
import { ILK_DURUM } from "./maliDurum";

afterEach(cleanup);
const goster = (o: ReactElement) => render(<OturumSaglayici oturum={sahteOturum().oturum}>{o}</OturumSaglayici>);

const girdi: MaliGirdi = { tahsilatlar: [{ kayitNo: "T-1", tarih: "2026-05-05", ay: "", muvekkilNo: "M-1", muvekkil: "Kurgu Ltd", dosyaNo: "", net: 10000, brut: 10000, kdv: 0, stopaj: 0, paraBirimi: "TRY", doviz: null, dovizBrut: null, esmm: "", durum: "Geçerli", sorumlu: "", aciklama: "x" }], anlasmalar: [], taksitler: [], masraflar: [], muvekkiller: [{ no: "M-1", ad: "Kurgu Ltd", buro: [], sorumlu: "" }], dosyalar: [] };
const durum = ILK_DURUM;

describe("Mali Özet: okunamayan anlaşma ya da taksit tablosu (R-15)", () => {
  it("R-15: with the agreements or instalments table unread, the Kalan alacak card says okunamadı, never an empty or zero card", () => {
    goster(<MaliOzet girdi={girdi} secenek={{ simdi: "2026-11-23" }} bos={false} durum={durum} anlasmalar={[]} anlasmaOkundu={false} />);
    expect(screen.getByRole("region", { name: "Kalan alacak" }).textContent).toMatch(/okunamadı/);
  });
  it("R-15: when the tables were read and nothing is owed, no such card is drawn", () => {
    goster(<MaliOzet girdi={girdi} secenek={{ simdi: "2026-11-23" }} bos={false} durum={durum} anlasmalar={[]} />);
    expect(screen.queryByRole("region", { name: "Kalan alacak" })).toBeNull();
  });
});
