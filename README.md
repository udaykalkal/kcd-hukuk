# KCD Hukuk 2.0

The office program of KCD Hukuk: dosyalar, müvekkiller, hearings, deadlines, tasks, documents, money and case-law
search in one web page. Lawyers use it in Turkish.

- The page is one built HTML file (`dist/index.html`).
- A small service (`hizmet/aktarici/`, Cloud Run) serves it, checks who is signed in, and is the only door to the data.
- Office records are in a Firestore database. Documents are in the office's Google Drive. Calendar entries are in
  Google Calendar. The database, the service, the secrets and the search machine are in Belgium (europe-west1).
- Case-law search runs on a separate machine (`hizmet/ictihat/`). It is switched on and off by hand.

## How to open it

**Lawyers:** open the office address in a browser, sign in with your Google account. Your e-mail must be on the Ekip
list. See `docs/KULLANIM.md`.

**On a developer's computer (made-up data only):**

```bash
npm ci                                     # Node 24 or newer
npx playwright install chromium webkit     # once, for the browser journeys
npm run sahte                              # build the made-up office into dist-sahte/
npx vite preview --outDir dist-sahte       # open it at the address it prints
npm test                                   # unit tests
npm run kontrol                            # types, layer rules, colours, all tests
npm run tam                                # kontrol + build + size check + browser journeys
node --test hizmet/aktarici/*.test.mjs     # tests of the service
```

The made-up office needs no Google account and touches nothing real. The test sign-in it shows is made up and is
not part of the real program.

## Rules that always hold

- The program never deletes a Drive file.
- Nothing that can be billed is switched on without the owner's yes.
- Nothing is published without the owner's word.

## Documents

| File | For whom | What |
|---|---|---|
| `docs/URUN.md` | the office | every screen, the roles, what the program never does (Turkish) |
| `docs/KULLANIM.md` | lawyers | the daily jobs, one short page each (Turkish) |
| `docs/ISLEVLER.md` | lawyers and auditors | what every screen and tab does, and the numbered checks an auditor tests (Turkish) |
| `docs/GIZLILIK.md` | the office | which data goes where (Turkish) |
| `docs/BAKIM.md` | maintainer | publish, roll back, backups, costs, secrets, support |
| `docs/MIMARI.md` | developers | how the code is built |
| `docs/VERITABANI.md` | developers | how the data is stored |
| `docs/KARARLAR.md` | developers | decisions in force |
| `CHANGELOG.md` | everyone | what changed, release by release |
Office program of KCD Hukuk
