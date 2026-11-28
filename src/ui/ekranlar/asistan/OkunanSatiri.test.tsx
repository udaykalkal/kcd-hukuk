import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OkunanSatiri } from "./OkunanSatiri";

/** Publish 1.1: under an answer, a document the model did not get whole is said in plain sight. */
const ciz = (p: Parameters<typeof OkunanSatiri>[0]) => renderToStaticMarkup(createElement(OkunanSatiri, p));

describe("what was read", () => {
  it("names cut documents and ones that did not fit, without opening anything", () => {
    const h = ciz({ adlar: ["A.pdf", "B.pdf"], kesik: ["B.pdf"], sigmayan: ["C.pdf"] });
    expect(h).toContain("2 belge okundu");
    expect(h).toContain("Yalnız bir bölümü okundu: B.pdf");
    expect(h).toContain("Sığmadığı için okunmadı: C.pdf");
  });

  it("adds nothing when every document went whole", () => {
    expect(ciz({ adlar: ["A.pdf"] })).not.toMatch(/bölümü|Sığmadığı/);
  });
});
