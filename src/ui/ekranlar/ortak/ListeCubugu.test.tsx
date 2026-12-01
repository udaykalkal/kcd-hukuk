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
import { FiltrePaneli } from "./FiltrePaneli";
const FiltrePanelSarmal = ({ ek }: { ek: React.ReactNode }) => <FiltrePaneli gruplar={GRUP} onDegis={() => undefined} onTemizle={() => undefined} ek={ek} />;

describe("2.16 the list bar", () => {
  it("on a wide screen the sort is on the bar (not in the Filtre panel) and the view selector is drawn once", () => {
    render(bar());
    expect(screen.getAllByRole("group", { name: "Görünümler" })).toHaveLength(1);
    const sirala = screen.getByLabelText("Sırala");
    expect(sirala.closest(".dl2-panel")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Filtre/ }));
    expect(screen.getAllByRole("group", { name: "Görünümler" })).toHaveLength(1);
    expect(screen.getByLabelText("Sırala").closest(".dl2-panel")).toBeNull();
  });
  it("the Filtre button carries the number of active filters as a badge", () => {
    render(bar());
    const dugme = screen.getByRole("button", { name: "Filtre · 2" });
    expect(dugme.querySelector(".lc-adet")?.textContent).toBe("2");
  });
});
