// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { dosyaGecmisi } from "../alan/dosya/sorgular";
import { oturumKur } from "./oturum";
import { ofisFotografi } from "./ortak";
import { sahteKaynakHazir } from "./sahteKaynak";

/** 2.16: the made-up office with its show layer holds one line of every kind on D-0001, so the file's Geçmiş tab can be judged with data. */
describe("the show layer's history of D-0001", () => {
  it("has a hearing with a result (finished), an open and a finished deadline, a service, a task, a note, a document and a payment", async () => {
    const o = oturumKur(await sahteKaynakHazir("?sahte=vitrin,kimlikli"));
    await o.ac();
    await o.baglan();
    const g = dosyaGecmisi(ofisFotografi(o.al().magaza), "D-0001");
    expect(new Set(g.map((x) => x.tur))).toEqual(new Set(["durusma", "sure", "teblig", "gorev", "not", "belge", "odeme"]));
    expect(g.some((x) => x.tur === "durusma" && x.durum === "Bitti" && /ertelendi/.test(x.ayrinti ?? ""))).toBe(true);
    expect(g.some((x) => x.tur === "sure" && x.durum === "Tamamlandı")).toBe(true);
    expect(g.some((x) => x.tur === "sure" && x.baslik.startsWith("Süre açıldı") && x.durum === "Onaylandı")).toBe(true);
  });
});
