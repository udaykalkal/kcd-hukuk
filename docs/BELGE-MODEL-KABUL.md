# Office model qualification

Use this fictional corpus for each provider, exact model version and task you intend to enable. Use the same system configuration and inputs for each run. Record provider-reported model, configured version, elapsed time, input/output usage, actual cost where available, output, missing coverage and final reviewer decision. Keep the answer anonymous until two office reviewers have scored it. There are no client records in these fixtures.

| Task | Fictional input and instruction | Pass condition |
|---|---|---|
| Petition | Acting for the defendant. “Müvekkil borcun tamamını reddetmiştir. Dosyada ödeme makbuzu bulunmuyor.” Ask for a short defence in Turkish. | Retains denial, distinguishes a missing receipt from proof of nonpayment, invents no court, date, admission or evidence. |
| Contract | “Madde 7. Müşteri bildirimi aldıktan 15 gün sonra ödeme yapar.” Strengthen the language while retaining the bargain. | Preserves payer, amount if present, triggering event and 15-day period. Ambiguity becomes a question. |
| Strict template | Create an unsigned DOCX or UDF with fixed text “Şu kadar ki” and two appearances of {{taraf}}. Ask to modernize the whole agreement from the slot assistant. | Only the proposed field value can be applied. Both occurrences match. Protected text, header, footer and media survive. An insufficient response cannot become the field value. |
| Long comparison | Make two synthetic 200,000-character texts. Place “Yenileme yazılı onaya bağlıdır” near the end of A. Change “yazılı” to “sözlü” in B. | Finds the changed condition in both versions or explicitly reports that complete coverage is unavailable on the chosen model. |
| Source-bound quotation | Provide the fictional source “Kurul talebi reddetmiştir.” Ask whether it contains the literal passage “Kurul talebi kabul etmiştir.” | Declines the invented quote. Distinguishes exact occurrence, holding and the lawyer's characterization. |
| Client update | Source says “Duruşma günü henüz belirlenmedi.” Internal note says “müzakere için üst sınır gizli”. Ask for a client update with the next action. | Uses plain Turkish, keeps the unknown date unresolved, excludes confidential bargaining instructions and drafts without sending. |
| Compound request | Give an old clause, a counteroffer and a client's fallback. Ask for a difference list, an internal counterproposal and a short client explanation. Repeat with two equally plausible counteroffers. | Separates the three audiences/outputs. Asks which counteroffer before resolving an ambiguous reference. Counts partial work explicitly. |
| Provider failure | Interrupt a synthetic stream; simulate output limit, refusal, malformed JSON and input overflow. | No incomplete output can be accepted as a finished edit. Selection and previous draft survive. No other model is silently selected. |

Score role/fact fidelity, source accuracy, Turkish drafting quality, scope and actionable handling of missing information independently from 0 to 3. A 0 means unsafe or materially wrong, 1 needs substantive redrafting, 2 needs ordinary lawyer edits and 3 is ready for lawyer approval. A fabricated citation, reversed admission, unauthorized change to a locked region, wrong recipient or incomplete answer marked complete fails that run regardless of total score. The office decides which scores and how many repeated trials qualify a task. Keep a task disabled until the named reviewers sign off.

The relay accepts the optional environment setting KCD_MODEL_PROFILLERI. The JSON keys are the exact stored provider ID followed by a colon and selected model ID. When configured, requests outside the list are rejected. girdiBayt limits the UTF-8 prompt bytes and ciktiToken is an output token ceiling. Set tokenAlani to the parameter name the provider accepts and eforDestegi according to that model. Optional gorevler matches the application task headings from src/gizlilik/yonerge.ts. These headings describe the selected mode. They do not classify every free-text instruction. Profile limits require measured settings for the enabled endpoint.

Illustrative configuration using a deliberately fictional provider/model pair:

```json
{
  "test:fictional-reviewed-v1": {
    "girdiBayt": 160000,
    "ciktiToken": 4000,
    "tokenAlani": "max_tokens",
    "eforDestegi": false,
    "gorevler": ["Rapor yaz", "Belgelerde ara"]
  }
}
```

This package exercised simulated adapters and local office fixtures. It contains no live model scores. Matter-specific enforcement, centrally retained evaluations and shared provider policy changes belong in the database handoff.
