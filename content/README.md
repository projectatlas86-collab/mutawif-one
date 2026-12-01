# Religious content workflow (Umrah Guide, Doa & Zikir)

Master Instruction 5.4, 5.5, 12.3: **Draft → Qualified Reviewer → Owner Approval → Publish.**

**Content version 2 (1 Dec 2026):** 10 guide topics and 2 doa (Talbiah, Niat ihram umrah) written in Claude's own words from the reference the Owner supplied: *Lembaga Tabung Haji — Kursus Haji, Minggu 10: Ibadat Umrah, Niat Bersyarat dan Tawaf Wada'* (PDF, 60 pages; not stored in this repo). Every item is **Draft** and shows a "not officially approved" notice until a qualified reviewer checks it and the Owner approves. "Common mistakes" is not covered by the source and stays "Coming soon".

Permission: the Owner confirmed on 1 Dec 2026 that these slides are shared openly for everyone by the ustaz (Owner's decision; no further permission needed). Still to do before release: have the reviewer check every item as rewritten here (especially the prohibitions/dam summary and the Arabic text).

## Format
Content lives in `apps/web/src/content/bundled.ts` (format: `apps/web/src/content/types.ts`).

Each guide topic and doa records:
- text in Bahasa Melayu and English (doa: Arabic, optional transliteration, translations)
- `sources` (book / hadith reference / authority)
- `status`: `pending` → `draft` → `reviewed` → `approved`
- `review`: reviewer name, review date, approver (Owner), approval date

The app **refuses** an "approved" item without reviewer, dates, approver and at least one source (automated check), and shows a "not officially approved" warning on anything not approved.

## Versioning
Every published change increases the pack `version`. Updates are validated before use; if an update is invalid or fails to save, the previous content stays in use.

## Needed from the Owner (D15)
1. Name of the qualified reviewer(s).
2. Preferred reference sources (e.g. JAKIM / Tabung Haji materials, specific books).
3. Who supplies the first draft text (reviewer, Owner, or Claude drafts for review — drafts are never shown as official).
