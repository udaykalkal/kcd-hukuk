// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { BelgeSatiri } from "../../../oturum/belgeVeri";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { OturumSaglayici } from "../../kancalar";
import { BelgeOnizleme } from "./BelgeOnizleme";

afterEach(cleanup);

const SATIR: BelgeSatiri = { kayitNo: "B-0001", taslakId: null, ad: "2026-11-01 Cevap dilekçesi v2.docx", tur: "Dilekçe", dosya: "D-0001", dosyaEtiketi: "D-0001", muvekkil: "Kurgu Ltd", surum: 2, durum: "Taslak", driveId: "drv1", kim: "AY", neZaman: "2026-11-01", taslakVar: false };

describe("19-UA-05 the saved document's window", () => {
  it("one main action (Drive'da aç), the others quiet", () => {
    render(<OturumSaglayici oturum={sahteOturum().oturum}><BelgeOnizleme satir={SATIR} onKapat={() => undefined} onSunuldu={() => undefined} /></OturumSaglayici>);
    const dialog = screen.getByRole("dialog");
    const dolu = [...dialog.querySelectorAll(".pencere-a .btn")].filter((b) => b.classList.contains("primary"));
    expect(dolu.map((b) => b.textContent)).toEqual(["Drive’da aç"]);
    expect(dialog.querySelectorAll(".pencere-a .btn").length).toBe(3);
  });

  it("the reason the page could not be read is a notice of its own, not grey body text", async () => {
    const t = sahteOturum();
    render(<OturumSaglayici oturum={t.oturum}><BelgeOnizleme satir={SATIR} onKapat={() => undefined} onSunuldu={() => undefined} /></OturumSaglayici>);
    await waitFor(() => expect(document.querySelector(".ba-sayfa .ba-not")).not.toBeNull());
    expect(document.querySelector(".ba-sayfa .ba-not")?.getAttribute("role")).toBe("status");
    expect(document.querySelector(".ba-sayfa p.muted")).toBeNull();
  });

  it("label and value sit side by side at the left, not at the two edges", () => {
    const css = readFileSync(resolve(process.cwd(), "src/ui/gorunum/belge-asistan.css"), "utf8");
    const dd = /\.ba-bilgi > dd \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(dd).toContain("text-align: left");
    expect(dd).not.toContain("flex-end");
  });
});
