import type { ClaudeHost } from "../google/claude";

/**
 * The made-up model of the FAKE build only (`?sahte=model`), so a conversation can be looked at in a browser. The published
 * page never contains this file (docs/MIMARI.md §11).
 */
export const sahteModel: ClaudeHost = {
  sample: async () => ({
    text: "Kira bedelinin tespiti davasında, kira sözleşmesindeki artış koşulu ve piyasa rayici birlikte değerlendirilmelidir.\n\nDavalı tarafın itirazı, bilirkişi raporundaki emsal karşılaştırmasına dayanmaktadır; bu nedenle raporun denetime elverişli olup olmadığının ayrıca incelenmesi gerekir.\n\nKaynaklar: dava dilekçesi, kira sözleşmesi.",
    model: "sahte",
  }),
};
