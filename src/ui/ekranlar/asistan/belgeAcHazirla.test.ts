// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { tamam } from "../../../cekirdek/yanit";
import { taslakBul, taslakMetinden, taslakSil, taslaklarOku } from "../belge/taslakDurum";
import { belgeAcHazirla } from "./belgeAcHazirla";

afterEach(() => {
  for (const t of [...taslaklarOku()]) taslakSil(t.id);
});

async function ac(sablonMetni: string) {
  const h = belgeAcHazirla("Davacı bedeli bildirmiştir.", { baslik: "yaz", sablon: { id: "s1", ad: "Beyan.docx" } });
  const t = taslakMetinden("Beyan", h.metin, "2026-12-05T10:00:00Z", "oturum", "D-0118");
  await h.sonra(t.id, { belgeMetni: async () => tamam({ metin: sablonMetni }) as never }, { simdi: "2026-12-05", dosyaNo: "D-0118" });
  return taslakBul(t.id)!;
}

describe("the paper of an answer written with a şablon", () => {
  it("keeps the template's pattern when the template marks places", async () => {
    expect((await ac("AÇIKLAMALAR\n{{açıklama}}")).kalip).toHaveLength(2);
  });

  it("takes no pattern from a template with no marked place: the paper was only written after its example", async () => {
    expect((await ac("Sayın ilgili,\nBilgilerinize sunarız.")).kalip).toBeUndefined();
  });
});
