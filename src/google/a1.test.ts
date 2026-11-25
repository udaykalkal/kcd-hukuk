import { describe, expect, it } from "vitest";
import { araligiOku } from "./a1";

describe("araligiOku", () => {
  it("reads a rectangle, an open end, a whole column, one cell and a whole tab", () => {
    expect(araligiOku("'liste'!A1:B3")).toEqual({ sekme: "liste", sutun1: 1, satir1: 1, sutun2: 2, satir2: 3 });
    expect(araligiOku("'liste'!A2:C")).toEqual({ sekme: "liste", sutun1: 1, satir1: 2, sutun2: 3, satir2: null });
    expect(araligiOku("liste!A:A")).toEqual({ sekme: "liste", sutun1: 1, satir1: 1, sutun2: 1, satir2: null });
    expect(araligiOku("'Ali''nin'!B3")).toEqual({ sekme: "Ali'nin", sutun1: 2, satir1: 3, sutun2: 2, satir2: 3 });
    expect(araligiOku("'Ali''nin'")).toEqual({ sekme: "Ali'nin", sutun1: 1, satir1: 1, sutun2: null, satir2: null });
    expect(araligiOku("A1:C3")).toEqual({ sekme: null, sutun1: 1, satir1: 1, sutun2: 3, satir2: 3 });
  });

  it("refuses what is not a range", () => {
    for (const kotu of ["", "liste", "'liste'!", "'liste'!1:2", "'liste'!A1:B2:C3", "'"]) expect(araligiOku(kotu)).toBeNull();
  });
});
