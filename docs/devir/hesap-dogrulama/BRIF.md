# Brief: independent verification of KCD Hukuk 2.0 calculators (26.11.2026)

Repository: /Users/uday/Documents/KCD Hukuk 2.0, branch faz5/hesap-dogrulama. Read AGENTS.md first (rules: integer kuruş, never delete files,
no invented legal numbers, only this repository). Owner: "test each of them and verify properly their working and calculations and confirm each
calculation deep". Lawyers will rely on the numbers. The program holds RULES in code; legal NUMBERS (rates, ceilings, tariffs) come from the office's
"Resmî tablolar" and are typed by the yönetici. A missing table must show "<tablo> <yıl> girilmedi" - never a guessed number.

For EACH calculator in your group:
1. Read the code (search + line ranges, not whole large files). State the legal rule and its SOURCE (kanun/madde, yönetmelik, tebliğ, official table
   and year). Find it online (WebSearch / web-fetch agent: mevzuat.gov.tr, resmigazete.gov.tr, sgk.gov.tr, adalet.gov.tr, tcmb.gov.tr, gib.gov.tr,
   barobirlik.org.tr (AAÜT)...). Cite every constant with its year. Do NOT invent rates; if you cannot find a source say "uncertain".
2. Work out AT LEAST 3 examples BY HAND from the rule (show the arithmetic) or take an official/published example (cite it). Include edge cases:
   leap year, year-end rate/table change, part-year, 30-day month / 31st, rounding to kuruş (half away from zero?), zero/negative/blank input,
   missing table. Work the arithmetic yourself independently (you may use a throwaway script in the scratchpad, NOT the calculator under test).
3. Run the calculator on the same inputs and compare. Write the examples as vitest tests in src/alan/hesap/dogrulama/<yourgroup>.test.ts
   (reuse the test helpers in src/alan/hesap/deneme.ts and the way existing tests such as src/alan/hesap/is/is.test.ts call the modules; table figures
   used in tests are real published figures with the source in a comment). Run with: npx vitest run src/alan/hesap/dogrulama/<yourgroup>.test.ts
4. A disagreement is a DEFECT: the failing test with the hand-worked example comes first (keep proof of it failing in your fragment), then fix the
   source, re-run, then run the neighbouring existing tests of that folder (npx vitest run src/alan/hesap/<folder>). Fix only files of your group.
   If the rule itself is uncertain or legally contested, do NOT silently pick: leave the code, mark it "uncertain" with what the office must confirm,
   and make sure the screen says so (warning line).
5. Do NOT run `npm run tam`, do not run browser suites, do not commit, do not touch src/ui/ekranlar/belge/ or src/alan/belge/, do not touch other groups' files.
6. Write your result into docs/devir/hesap-dogrulama/<yourgroup>.md : one section per calculator with: status (VERIFIED / FIXED / UNCERTAIN),
   legal rule + source, table of examples (inputs | hand-worked expected | calculator result | match), defects found and fixed (what was wrong),
   and what the office must confirm. Short, plain English; Turkish legal terms are fine.
7. Final report to me (max 15 lines): per calculator status, defects fixed (file:line), uncertain items. Say plainly what you could not check.
