# Ayar — settings

Product spec, task 3.10. Screen: `#ayarlar`. Areas only. This file has no writer.

Architecture: `docs/MIMARI.md` §1, §4, §8, §9 (wins). Decisions: `docs/KARARLAR.md` Y-27. Connection file: `docs/sozlesme/baglanti-dosyasi.md`.

## Areas

- **Ben.** This person. E-mail and password select who is at the keyboard. That is not authentication. PIN (4–6 digits, salted SHA-256, readable by the office) is only a lock screen, not security.
- **Büro ve ekip.** The office and the team.
- **Asistan.** The key this person picks.
- **Bağlantı ve durum.** Connection and status. The dry-connect report lists problem kinds and counts, and no cell values.

## Account and keys

E-mail and password on `KCD HESAPLAR` select who is at the keyboard (Y-27). Colleagues who can open that sheet can read the plaintext password. A person may have several keys. SAĞLAYICI is any name. HAT `ofis` sends a prepared case only through `gizlilik/hazirla`. HAT `deneme`, including a cell that says `TRIAL`, sends no case, no document, no client name, and no identity number. An ofis provider is chosen in settings before case text is sent.

Keys and passwords are not copied into the client read cache. Kaydedildi is said only after a matching read-back (MIMARI §4).

## Anahtarlar

Office-wide AYARLAR keys named by the bağlantı contract: `otomatikKilit`, `driveYerleri`, `sureKuralOnayi.<id>`, the Asistan instructions, the büro style. An unknown ANAHTAR is kept and listed under Bağlantı ve durum. `driveYerleriAktar` is named there and is not specified here. No writer.
