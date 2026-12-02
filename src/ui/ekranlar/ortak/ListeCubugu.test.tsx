// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ListeCubugu } from "./ListeCubugu";
import type { FiltreGrubu } from "./FiltrePaneli";

afterEach(cleanup);
const GRUP: FiltreGrubu[] = [{ id: "d", ad: "Durum", secili: ["Derdest", "Kapalı"], secenekler: [{ deger: "Derdest", adet: 2 }, { deger: "Kapalı", adet: 1 }] }];

function bar() {
  return (
    <ListeCubugu
      yerTutucu="Ara" aramaAdi="Ara" sorgu="" onSorgu={() => undefined} say="3 kayıt"
      sira={{ deger: "a", secenekler: [{ id: "a", ad: "Ad" }, { id: "b", ad: "Tarih" }], onDegis: () => undefined }}
      gorunumler={[{ id: "liste", ad: "Liste" }, { id: "kart", ad: "Kart" }]} gorunum="liste" onGorunum={() => undefined}
      filtre={(ek) => <FiltrePanelSarmal ek={ek} />}
    />
  );
}
import { ESKI_KAYITLAR_ACIKLAMASI, FiltrePaneli } from "./FiltrePaneli";
const FiltrePanelSarmal = ({ ek }: { ek: React.ReactNode }) => <FiltrePaneli gruplar={GRUP} onDegis={() => undefined} onTemizle={() => undefined} ek={ek} />;

describe("2.16 the list bar", () => {
  it("on a wide screen the sort is on the bar (not in the Filtre panel) and the view selector is drawn once", () => {
    render(bar());
    expect(screen.getAllByRole("group", { name: "Görünümler" })).toHaveLength(1);
    const sirala = screen.getByRole("button", { name: /^Sırala/ });
    expect(sirala.closest(".dl2-panel")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
    expect(screen.getAllByRole("group", { name: "Görünümler" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Sırala/ }).closest(".dl2-panel")).toBeNull();
  });
  it("19-UB-09: the sheet names its two parts: the view and sort first, then the filters; a group may explain itself", () => {
    const grup: FiltreGrubu[] = [{ id: "e", ad: "Eski kayıtlar", aciklama: ESKI_KAYITLAR_ACIKLAMASI, secili: [], secenekler: [{ deger: "Kapalı dosyalar", adet: 4 }] }];
    render(<ListeCubugu yerTutucu="Ara" aramaAdi="Ara" sorgu="" onSorgu={() => undefined} say="3 kayıt" ekstra={<button type="button" className="btn">CSV indir</button>} filtre={(ek) => <FiltrePaneli gruplar={grup} onDegis={() => undefined} onTemizle={() => undefined} ek={ek} />} />);
    fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
    const panel = screen.getByRole("dialog", { name: "Filtre" });
    const metin = panel.textContent ?? "";
    expect(metin.indexOf("Görünüm ve sıra")).toBeGreaterThanOrEqual(0);
    expect(metin.indexOf("Görünüm ve sıra")).toBeLessThan(metin.indexOf("Süzgeçler"));
    expect(metin.indexOf("Süzgeçler")).toBeLessThan(metin.indexOf("Eski kayıtlar"));
    expect(metin).toContain("Kapanmış dosyalar burada toplanır. Hiçbiri silinmez");
  });

  it("with no filters the sheet draws no 'Görünüm ve sıra' heading over a lone control", () => {
    render(<ListeCubugu yerTutucu="Ara" aramaAdi="Ara" sorgu="" onSorgu={() => undefined} say="3 kayıt" ekstra={<button type="button" className="btn">CSV indir</button>} />);
    fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
    expect(screen.getByRole("dialog", { name: "Filtre" }).textContent).not.toContain("Süzgeçler");
  });

  it("the Filtre button carries the number of active filters as a badge", () => {
    render(bar());
    const dugme = screen.getByRole("button", { name: "Filtre · 2" });
    expect(dugme.querySelector(".lc-adet")?.textContent).toBe("2");
  });
});
