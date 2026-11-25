import { describe, expect, it } from "vitest";
import { csvMetni } from "./csv";

describe("csvMetni", () => {
  it("joins with semicolons, starts with a byte-order mark and ends each line with CRLF", () => {
    expect(csvMetni(["Ad", "Tutar"], [["Alfa", "1.250,50 TL"]])).toBe("﻿Ad;Tutar\r\nAlfa;1.250,50 TL\r\n");
  });
  it("quotes a cell with a semicolon, a quote or a newline", () => {
    expect(csvMetni(["a"], [['x;"y"\nz']])).toBe('﻿a\r\n"x;""y""\nz"\r\n');
  });
  it("writes a formula-looking cell as text but leaves a negative amount alone", () => {
    expect(csvMetni(["a"], [["=1+1"], ["-cmd"], ["-1.250,50 TL"]])).toBe("﻿a\r\n'=1+1\r\n'-cmd\r\n-1.250,50 TL\r\n");
  });
});
