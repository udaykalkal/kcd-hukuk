// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { YanitSatiri } from "./YanitKartlari";
import { yanitRolu } from "./yanitRolu";

afterEach(cleanup);

describe("19-UA-14 the answer line says who answered", () => {
  it("a backup model's answer says 'yedek model' beside the office's role name", () => {
    const g = render(<YanitSatiri okunan={["A.pdf"]} rol="Ayrıntılı" yedek sn={4} />);
    expect(g.container.textContent).toContain("Ayrıntılı · yedek model · 4 sn");
  });
  it("an ordinary answer says nothing about a backup", () => {
    const g = render(<YanitSatiri okunan={["A.pdf"]} rol="Hızlı" sn={4} />);
    expect(g.container.textContent).toContain("Hızlı · 4 sn");
    expect(g.container.textContent).not.toContain("yedek");
  });
  it("the relay's role wins; no relay answer (own key, old setting) shows nothing new and never a model id", () => {
    const yok = { yanitRolu: () => null };
    expect(yanitRolu(yok, null, { iz: "i1", model: "claude-sonnet-4-5" })).toEqual({});
    const var1 = { yanitRolu: () => ({ model: "m", rolAdi: "Uzun belge", yedek: true }) };
    expect(yanitRolu(var1, null, { iz: "i1", model: "m" })).toEqual({ rol: "Uzun belge", yedek: true });
    const asil = { yanitRolu: () => ({ model: "m", rolAdi: "Hızlı", yedek: false }) };
    expect(yanitRolu(asil, null, { iz: "i1", model: "m" })).toEqual({ rol: "Büro modeli" });
  });
});
