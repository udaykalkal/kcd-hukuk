import { describe, expect, it } from "vitest";
import { degisecekler } from "./topluSecim";

const R = [{ kayit: "D-1", durum: "Derdest", sorumlu: "AY" }, { kayit: "D-2", durum: "", sorumlu: "" }, { kayit: "D-3", durum: "Derdest", sorumlu: "SK" }];
const hepsi = new Set(["D-1", "D-2", "D-3"]);

describe("degisecekler: only the files a bulk change would alter are saved", () => {
  it("leaves out files that already have every chosen value", () => {
    expect(degisecekler(R, hepsi, "", "Derdest")).toEqual(["D-2"]);
    expect(degisecekler(R, hepsi, "AY", "")).toEqual(["D-2", "D-3"]);
    expect(degisecekler(R, hepsi, "AY", "Derdest")).toEqual(["D-2", "D-3"]);
  });
  it("keeps to the ticked files, and with nothing chosen lists the ticked ones", () => {
    expect(degisecekler(R, new Set(["D-1"]), "", "Derdest")).toEqual([]);
    expect(degisecekler(R, new Set(["D-1", "D-3"]), "", "")).toEqual(["D-1", "D-3"]);
  });
});
