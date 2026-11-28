import { describe, expect, it } from "vitest";
import { devamBilgisi } from "./devam";

describe("devamBilgisi (publish 1.33)", () => {
  it("starts the next kind with the same client, other side and lawyer, linked to this file", () => {
    expect(devamBilgisi("arabuluculuk", { kayit: "D-7", karsi: "Deniz A.Ş.", sorumlu: "AY", esas: "1/1" }, "M-1")).toEqual({ tur: "dava", muvekkil: "M-1", karsi: "Deniz A.Ş.", sorumlu: "AY", devam: "D-7" });
    expect(devamBilgisi("dava", { kayit: "D-8" }, "")).toEqual({ tur: "icra", devam: "D-8" });
  });
});
