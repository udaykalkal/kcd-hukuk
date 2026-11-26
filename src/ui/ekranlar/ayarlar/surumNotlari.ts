/** What changed in each release, in a lawyer's words, newest first. CHANGELOG.md says the same with a technical line. */
export interface SurumNotu {
  surum: string;
  /** The day of the release, ISO. */
  tarih: string;
  /** At most five short lines. */
  maddeler: readonly string[];
}

export const SURUM_NOTLARI: readonly SurumNotu[] = [
  {
    surum: "2.0",
    tarih: "2026-11-26",
    maddeler: [
      "Ayarlar dört sayfada toplandı: Ben, Ofis, Asistan ve İçtihat, Veri ve bakım.",
      "Her gün ilk giren yönetici ile bütün kayıtların yedeği alınır ve doğrulanır.",
      "Yönetici bir yedeği geri yükleyebilir; öncesinde o anki durumun da yedeği alınır.",
      "Bakım açıkken kayıt yazılmaz ve ekranın üstünde “Bakım” yazısı görünür.",
    ],
  },
];
