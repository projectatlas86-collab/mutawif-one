# Religious content workflow (Umrah Guide, Doa & Zikir)

Master Instruction 5.4, 5.5, 12.3: **Draft → Qualified Reviewer → Owner Approval → Publish.**

The app currently ships **no religious text**. Guide topics show "Akan datang / Coming soon" until reviewed content is added.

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
