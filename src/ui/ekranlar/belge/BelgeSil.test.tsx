// @vitest-environment jsdom
import { useSyncExternalStore } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { belgeGorunumu, silinenKopyalar } from "../../../oturum/belgeVeri";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum, type SahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BelgePencere } from "./BelgePencere";
import { taslakBul, taslakMetinden, taslaklariDinle, taslaklariTemizle, taslaklarOku, taslakYaz } from "./taslakDurum";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  taslaklariTemizle();
});

function Bagli({ id }: { id: string }) {
  const liste = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const taslak = liste.find((t) => t.id === id);
  if (!taslak) return <p>silindi</p>;
  return <BelgePencere taslak={taslak} mode="page" simdi="2026-11-23" kim="AY" dosya={{ kayitNo: taslak.dosyaNo }} />;
}

/** A draft saved to Drive (its record is in the office's list), open in the editor. */
async function kayitliTaslak(degisti = false): Promise<{ t: SahteOturum; id: string }> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  await t.oturum.komut("belgeKaydet", { komutId: "b1", dosya: "D-0001", ad: "Cevap v1.docx", tur: "dilekçe", driveId: "drv-1" });
  const ilk = taslakMetinden("Cevap", "Sayın Mahkeme", "2026-11-23T07:00:00Z", "AY", "D-0001");
  taslakYaz({ ...ilk, drive: { id: "drv-1", no: 1, url: "https://drive.google.com/file/d/drv-1", ad: "Cevap v1.docx" }, ...(degisti ? { degisti: "10:05" } : {}) });
  return { t, id: ilk.id };
}
const ac = (t: SahteOturum, id: string) => render(<OturumSaglayici oturum={t.oturum}><Bagli id={id} /></OturumSaglayici>);
const maddeler = () => {
  fireEvent.click(screen.getByRole("button", { name: "⋯" }));
  return screen.getAllByRole("menuitem").map((m) => m.textContent ?? "");
};
const kayitlar = (t: SahteOturum) => {
  const m = t.oturum.al().magaza;
  return m ? (belgeGorunumu(m, [], "AY")?.satirlar ?? []) : [];
};
const gizli = (t: SahteOturum) => {
  const m = t.oturum.al().magaza;
  return m ? [...silinenKopyalar(m, taslaklarOku())] : [];
};

describe("“Sil” for a saved document in the editor", () => {
  it("a saved, unchanged paper has one “Sil” that removes its record after saying what stays", async () => {
    const { t, id } = await kayitliTaslak();
    ac(t, id);
    const ogeler = maddeler();
    expect(ogeler).toContain("Sil");
    expect(ogeler).not.toContain("Taslağı sil");
    fireEvent.click(screen.getByRole("menuitem", { name: "Sil" }));
    const f = await screen.findByRole("dialog", { name: "Belgeyi sil" });
    expect(f.textContent).toContain("Drive’daki dosyaya dokunulmaz");
    // a window that removes something has the red button, as everywhere in the program
    expect(within(f).getByRole("button", { name: "Sil" }).className).toBe("btn danger dolu");
    await act(async () => {
      fireEvent.click(within(f).getByRole("button", { name: "Sil" }));
    });
    await waitFor(() => expect(kayitlar(t)).toEqual([]));
    // the unchanged copy goes out of sight with its record, and is not thrown away: "Geri al" brings both back
    expect(gizli(t)).toEqual([id]);
    expect(taslakBul(id)).toBeDefined();
  });

  it("a saved paper with unsaved changes offers both: the saved record, and the draft", async () => {
    const { t, id } = await kayitliTaslak(true);
    ac(t, id);
    const ogeler = maddeler();
    expect(ogeler).toContain("Kayıtlı belgeyi sil");
    expect(ogeler).toContain("Taslağı sil");
  });

  it("a changed copy stays in sight when its record is removed: it holds work that is nowhere else", async () => {
    const { t } = await kayitliTaslak(true);
    const no = kayitlar(t)[0]?.kayitNo ?? "";
    await t.oturum.komut("belgeSil", { komutId: "s1", kayitNolar: [no] });
    expect(gizli(t)).toEqual([]);
  });

  it("undoing the removal brings the copy back into sight", async () => {
    const { t, id } = await kayitliTaslak();
    const no = kayitlar(t)[0]?.kayitNo ?? "";
    await t.oturum.komut("belgeSil", { komutId: "s1", kayitNolar: [no] });
    expect(gizli(t)).toEqual([id]);
    await t.oturum.geriAl("s1");
    expect(gizli(t)).toEqual([]);
    expect(kayitlar(t)).toHaveLength(1);
  });
});
