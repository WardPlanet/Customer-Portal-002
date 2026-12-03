# Planet DDS Wiki: handoff

The current state of the wiki prototype: what it does, how it is built, what is still open. Hosting: `docs/IT-summary.md` (one page for IT) and `README.md` (detail). The old change log was removed; it is in git history.

- **Branch:** `claude/lucid-heisenberg-urrlnj` (everything is committed and pushed).
- **Wiki artifact (the clickable prototype):** https://claude.ai/artifact/EUELV7Cyms7pydZGRPsX7W (version 337, private).
- **Style guide artifact:** https://claude.ai/artifact/9KMppsTLNtGRWkL3pECWCf (version 27).
- **Tests:** `npm test`, 133 passing (rules, search, import, admin, photos, and the Node server's library routes).

## 1. What it is

An internal wiki for Planet DDS: a search-first reading experience for everyone, plus an authoring and review workflow for
teams. Teams own pages; every page has a person as owner; a team lead approves what goes live; pages expire after 180 days
unless reviewed. Pages are Internal-Only or Client-Safe (public).

It runs two ways with the same code:
- **With the Node server** (`npm start`): pages are files on disk, AI calls go through the server.
- **As a single-file Claude artifact** (`npm run build:artifact`, then publish `dist/page-editor-artifact.html`): pages live in the
  browser's storage, the AI is Claude's built-in AI, and the Department and "Acting as" dropdowns stand in for sign-in.

## 2. Run, build, test

```
npm install                                # on a server: npm ci --omit=dev (no known vulnerabilities; pdfjs-dist is build-time only)
ANTHROPIC_API_KEY=... npm start        # http://localhost:3000, no key: AI buttons are greyed out
npm run build:artifact                 # writes dist/page-editor-artifact.html
npm test                               # node --test tests/*.test.cjs
```

Code standards: plain ES2017 with `var`, no framework, no bundler, readable (never minified). Banned packages: Moq, AutoMapper v13
and earlier is the only acceptable AutoMapper range (neither is used).

## 3. Where things are

| File | What it is |
| --- | --- |
| `workflow.cjs` | **All the rules**: statuses, who may do what, expiry, delete and trash rules, owner republishing, summaries. Used by the server and the browser, so they cannot drift. |
| `store.js` | The browser side's data layer: the local backend (browser storage), the HTTP backend (server), and the modes (Admin, Public, Signed in with no team). |
| `library-ui.js` | The screens: library, live page, review view, editor wiring, top bar, bell, search page. |
| `app.js`, `index.html`, `styles.css` | The editor (blocks, Page setup bar, footer, import, PDF export) and the shared styles. |
| `outline.js` | "On this page": the outline, its scroll tracking and click behaviour (used by the live page and the editor). |
| `auth.js` | Who is asking: the prototype's "Acting as", or the signed-in email from a trusted sign-in proxy. |
| `library.js`, `server.js` | The Node server: library routes, trash, emails queue, housekeeping, AI and import routes. |
| `search.cjs`, `search-log.cjs`, `search-review.js` | Search ranking, the search log, and the lead's Search review screen. |
| `batch.js`, `batch-core.cjs`, `importer.js`, `ai.js` | Import (one document, or batch of several), AI calls. |
| `admin.js`, `admin-core.cjs`, `teams.js`, `teams/*.json` | Admin tools and the team rosters. `teams-parked/support.json` holds the removed Support team. |
| `Dockerfile`, `.dockerignore` | The container for IT (production packages only, non-root, health check, data on a `/data` volume). Written but not built here (no Docker daemon in the build environment); the same steps were run by hand. |
| `fonts/` | The two typefaces as files (Inter, Source Serif 4; SIL Open Font License) so no page asks Google for them. The artifact build drops the `@font-face` block and links Google Fonts instead. |
| `guidelines/` | The style guide, the import rules and the **client reply guidelines** the AI follows. Editable text; the server reads each fresh on every request. `client-reply-guidelines.md` sets the tone, words to avoid, the shape and an example of the voice for drafted client replies (the artifact build embeds it as `window.CLIENT_REPLY_GUIDELINES`). |
| `notifications.md` | The email copy and the rules for when each is sent (not sent yet, see section 8). |

## 4. Who can do what

| | Can | Cannot |
| --- | --- | --- |
| **Signed out (public)** | Search and read live **Client-Safe** pages. No owner details. | Anything internal. |
| **Signed in, on no team** | Search and read **every** live page (public and internal), see each page's owner and contacts, ask a question about a page, copy a link, export a PDF. | Have a library, create, import, edit, see drafts or get notifications. They get a library only when a team lead adds their email to a roster. |
| **Owner / team member** | Library of their own pages. Create, import, edit, submit for review. Delete their own **drafts** (never published, not in review). Ask the lead to delete anything live or in review. Restore their own deleted drafts. Edit a live page's draft (saved by hand). Publish edits to a live internal page **only if the lead allowed it** for that page. | Change owner, team or visibility. Publish without review otherwise. Delete live pages. |
| **Team lead** | Everything above, plus: publish **without review** (no Submit or Review in the editor; the main button is Publish), approve or send back, ask for changes on a live page, renew, unpublish, change owner and visibility, delete any page (tick box), restore from Recently deleted, decide per page whether the owner may republish, bulk actions and Select by, backups, Team and roles, Search review. | See other people's unsubmitted drafts. |
| **Admin** | Acts as the lead of every department, plus the Admin tools (create and edit teams, move people). | Same draft privacy as the lead. |

## 5. Page lifecycle

- **Statuses:** Draft, In review, Sent back, Live, Unpublished. A page that is live and has an edit shows **Live** with **Draft** beneath
  (owner only), or **In review** over **Live** once the edit is submitted.
- **Submitting:** every Submit button reads **Submit for approval** and opens a pop-up with a tick box ("I have checked this page and it is ready for review") that must be ticked first. The lead's Publish has no such pop-up.
- **Review:** the owner submits, the lead approves or sends back with a note. After submit the page is locked for the owner. The lead publishes their own work directly.
- **Live pages:** an edit starts as a copy; it is **never autosaved**. Save draft and Submit for approval (or Publish) both turn on with the first change (a draft does not have to be saved to be submitted), Delete draft turns on once a draft is saved, and leaving with unsaved changes asks Save draft / Leave without saving. Deleting a saved draft "reverts to the live page". On the library, **Submit for approval** shows for a live page only once the draft has saved changes (opening Edit and leaving without saving does not make it appear).
- **Someone else saved this draft:** nothing is recorded per save (a draft is one version that each save overwrites; the per-section change list, undo and protected sections were removed). A draft keeps who saved it last and when; if that was someone else and you have not seen it, a yellow line under the blue bar says "Micah saved changes to this draft on ..." with **Got it** (and, on a draft of a live page, **Show what changed**). Saving yourself counts as having seen it, and nobody's changes are ever held back. **What changed** (a button in the read-only view of a draft or an edit waiting for review, and in the yellow line) compares the draft with the live page section by section (`W.diffContent`), worked out when it is opened. Node: `POST /api/library/pages/:id/versions/:n/seen`; `GET versions/:n` returns `unseen`.
- **Edit lock:** one person, in one browser window, edits a page at a time. The editor claims the page when it opens and renews the claim every 30 seconds (`page.editing`, `claimEditing` in `workflow.cjs`, `LOCK_SECONDS` 120); a claim that is not renewed lapses, so a closed tab never locks a page for good. While someone else holds it, **Edit** is greyed out everywhere (library row, live page, review view) with a note underneath ("Scott Archer is editing", or "You are editing this in another window"); opening the editor by address shows the read-only view with the same note. The team lead can **Take over editing** ("..." menu, with a prompt); the other window is told at its next check and can no longer save. Leaving the editor releases the lock. Node routes: `POST pages/:id/editing` and `editing/release`; `POST pages/:id/edit` refuses a locked page.
- **Owner republishing:** a lead can allow the owner of one live, internal page to republish without review (the **Allow owner to republish** toggle in Page setup, edit mode, lead and Admin only; also asked once when the lead first publishes an internal page). It never applies to public pages and the owner cannot change owner or visibility that way. The lead is told in the bell for a week.
- **Demo pages for testing expiry:** the Testing bar (browser prototype only) has **Add demo pages** / **Remove demo pages**. It adds seven live pages titled "Demo: ..." with old last-update dates (expires in 14 days, in 5 days (public), today, expired 12 days ago (public), expired 45 days ago, a page the team lead owns that expires in 3 days, and a healthy one), made through the normal rules (`addDemoPages` in `store.js`). Adding again replaces the earlier ones.
- **Expiry:** 180 days from going live. "Expiring soon" from day 165 (owner only), "Expired" for everyone. A page that is expiring soon or expired has a **Review** button in the library (and in the alert bars). The review page offers **Edit** and **Approve (no changes needed)** (the lead also **Request changes**), in the blue bar and in the bottom bar. **Approve (no changes needed)** keeps the page exactly as it is and starts its 180 days again, **with no approval from the team lead**: the owner can do it for their own page once it is due (before that the server refuses: "not due"), the lead for any page. The lead is told like any republish without review (a week in the bell, and an email in the outbox). It records a new version "Reviewed by X: no changes needed" (`renewLive` in `workflow.cjs`). An unchanged copy left by opening Edit and leaving does not count as work in progress (the buttons still show, and approving replaces that copy); a draft with real changes does block it. Submitting an expiring page for review is no longer the owner's route.
- **Recently deleted** is the same table as the other pages (Page, Status, Owner, Visibility, **Date deleted** in place of Updated, with who deleted it and the days left), the left bar shows what the page was (green live, grey draft), and a page whose deletion was requested shows "Deletion requested by X" under its status (kept in the trash record as `requestedBy`). The **Live** tab shows a count like the other tabs.
- **Deleting:** owners delete their own drafts; live or in-review pages need a deletion request that the lead keeps or accepts. Every delete moves the page to **Recently deleted** for **30 days** (restorable), then it is gone. The lead confirms every delete with a tick box.
- **Visibility:** required before submit or publish. Making a page public asks first.

## 6. Screens and behaviour worth knowing

**Library** (team members only): a sticky top bar holds Import document(s), Team and roles and More (lead), New page and the bell. Under the search, coloured **alert bars** appear only when they have something: waiting for review (blue, lead), sent back (orange, owner), expiring soon (yellow), expired (red), deletion requests (maroon, lead). Each opens to its pages. Tabs: All (the landing tab), Your drafts, In review (For review for the lead), Live, Recently deleted. Rows carry their status as a coloured left bar: grey for a draft, a strong green for live (a lighter green looked too much like the grey), blue in review, orange sent back, and the same green bar for a page that is expiring soon or expired (the bar follows the status only; the pale yellow or red row tint says it is expiring or expired). A draft that was never live has no expiry. The lead also gets **Select by**, then the pills for what is chosen, then the action bar (# selected, Publish, Unpublish, Change owner, Change visibility, Delete, Clear).

**Status colour standard** (also in the style guide): red error or expired, yellow or orange warning, green Live, blue information and in review and the primary action, grey inactive or not live. Colour is never the only signal.

**Leaving with unsaved page setup changes** (owner, linked member, visibility; the Save changes bar is showing): Back to library asks **Save changes / Don't save / Cancel** (`askSaveSetup`), and closing the tab shows the browser's warning. Unsaved page content is asked about separately, as before.

**Saving page setup without republishing:** on a live page, changing the setup (owner, linked people, visibility, allow owner to republish) shows a blue **Save changes** and a **Cancel** at the lower left of the Page setup box (the same size as the blue bar's buttons). They are hidden until a setup change is made and disappear again after Save changes or Cancel; Cancel puts the unsaved change back. Save changes applies them straight to the page (`updateSetup` in `workflow.cjs`; `POST /api/library/pages/:id/setup`): no new draft, no republish, no review. The team lead changes all four; an owner only who is linked (an owner's visibility change is part of the draft they submit). These changes do not turn on Save draft or Submit for approval.

**AI assist on an empty title or description:** the sparkle button next to the title and the description is normally greyed out until there is text. Once the rest of the page has about 150 words (`WRITE_FROM_PAGE_WORDS` in `app.js`; title and description are not counted), it works on an empty title or description too and writes one from the page (suggested as a card to add or dismiss).

**Greyed-out items in Page setup** (Team, Reviewer, and Allow owner to republish when it does not apply) all look the same: a faint label, faded text, a muted fill, a light border, and a chevron on the boxes (Team's look is the standard).

**Page setup bar:** Team, Reviewer, Owner, Linked member (one person), Visibility, Allow owner to republish. **Delete draft** and **Save draft** are on every edit page (Delete draft is greyed out on a new page until it is saved; on a page that was never live it deletes the whole draft to Recently deleted, on a live page it throws the draft away and reverts to the live page). **Allow owner to republish** is on every edit page too and greyed out, with the reason as its tooltip, when it does not apply: the page is not live yet, the viewer is not the team lead, the page is public, or the team lead owns the page (it reads **Allow**, greyed out, because the lead publishes without review; as soon as the page has another owner it becomes **Requires review** and available). **The toggle applies at once** (it is not one of the pending page setup changes, so it never shows Save changes): it is greyed with "Save or cancel the change of owner first" while a different owner is chosen but not saved, and is redrawn from the saved page after Save changes. **Turning it on** (the lead or Admin flipping the toggle to Allow) asks "Allow [owner] to republish this document?" with a tick box and **Allow** / **Cancel**; Cancel leaves it off. The same question is asked the first time the lead publishes an internal page, except when the lead owns the page (nobody to allow). **When the owner changes** (the lead or Admin picks another owner, a person is replaced, or pages are handed over) the setting goes back to **Requires review**, so a new owner starts without the right (`setOwner`, `reassignRole`, `replacePerson` in `workflow.cjs`; the editor's toggle resets as soon as a different owner is chosen, and Cancel puts it back). Greyed while reviewing. Footer: Delete draft (live drafts), Save draft, and Submit for approval (Publish for the lead or an owner allowed to republish). The blue bar above the page repeats those same three, in the same order, with the same labels and greyed-out states (they copy the footer buttons, `syncBarButtons` in `app.js`). There is no Review button in the editor. A greyed-out Delete draft is neutral grey, not red.

**Live page view:** a page that is expiring soon or expired shows Edit and Approve (no changes needed) (and Request changes for the lead) in the blue bar and the bottom bar; otherwise the owner sees Edit, and the lead Edit and Request changes.

**On this page** has the same row spacing in the editor, the read-only review view and the page view (6px above and below each line).

**Live page:** left column (logo, search, On this page, Related pages, Copy link, Export PDF), owner and contacts under the title, **Ask a question about this page** (employees only). "On this page" tracks scroll from worked-out positions (the last sections share the end of the scroll), and a clicked link overrides the highlight until the reader scrolls. Clicking an outline link highlights the section in light blue until the next click, then fades; the link icon gives the yellow, shareable highlight.

**Version history:** open only from the editor: a **Version history** link at the right of the Page setup heading (once the page is saved; on a live page it reads "Version history · v2"). It is not on the page view. It lists every version with who wrote it and when; **View details** shows the notes, the review steps and, on the first version, the import notes. **Restore** (on a version that is no longer live) is in the list and also in the bottom bar of **Read this version** (the read-only view of an older version, button "Restore this version"); it starts a new draft from it ("Restored from version N") that needs approval like any edit, or, inside the editor, loads that text into the open draft. The live version stays live until the new draft is published.

**Import record:** what the AI did at an import is kept on the page as `page.importRecord` (not in its text, so never in the live page, search or diffs): the source file, who imported and when, the **points it flagged** (listed for reference; there are no approve or deny buttons) and the **suggestions** (replace, add or remove, each applied, dismissed or not decided, with who and when). The editor sends it with Save draft (`PageEditor.getImportRecord`, `keepImportRecord` in `library-ui.js`); batch import saves its flagged points the same way (the "Check:" version note stays). The first import's record sticks to the page; a later save from the same import updates the suggestions' outcomes. Where it shows: only in the editor right after the import (the bars at the top) and afterwards in the **Version history**, inside the details of the first version, as "Import notes" coloured like the top bars (the flagged points in yellow, the suggestions in blue, each tagged Add, Replace or Remove in that button's colour, with its outcome). Once the creator leaves that first session nothing is shown at the top of the editor or the page view any more. The version an import created is labelled **Import**, not Draft (version history, the read-only banner and the editor banner). Not shown to the public. Node: `POST /api/library/pages/:id/import-record`; `workflow.cjs`: `setImportRecord`. Open question: whether a flagged point should block going live (there is no longer a decision to check, so probably not).\n\n**Defaults in batch import for the team lead and Admin:** the owner of every document defaults to the person importing (the lead; for Admin, the lead of the department), and can be changed per document or for all; the visibility defaults to **-** (not chosen) and is **not required** to create the drafts (it is needed only to submit or publish; the library shows "Not set"). **Visibility and owner in batch import** are chosen per document on each card of the review, on the same line as the title (not on the files step); the settings box at the top has "Set the owner of every document to" and "Set the visibility of every document to" as shortcuts that fill every card (each can still be changed). A public (Client-Safe) document is created as a public draft; it is still reviewed before it goes live.

**Marking multi-document files:** after choosing files, a step called "Does any file hold several documents?" lists each file with a **Holds several documents** box and a **Continue** button. Nothing is read by the AI until Continue. Unmarked files are one document each; a marked file is split by the AI (or at its headings) into documents kept within that file's range; one marked file on its own uses the usual scan (with Check for documents again). Mixed batches are fine. The old single tick box on the first screen is gone.

**Batch import review** (the list of documents before Create) is condensed: each document is one compact card with a checkbox, a title box (not full width) and one line under it (sections, word count, and a warning if the library already has a page with that title); the preview line is gone. **Merge with the one above** appears only between documents that come from the same marked file, and those documents are joined by a clearly visible blue dotted line between their cards; separate files are separate documents and have no Merge.

**Batch import:** pressing Create sends you straight back to the library (the work keeps running). The documents still to be built show in All and Your drafts as **greyed rows with a moving green bar** ("Building" for the one being made, "Waiting" for the rest; a document that fails shows "Could not be built" with the reason). As each draft is built it becomes a normal draft row with a **white check in a green circle** next to its title; the check marks (and failed rows) go when the library page is left (`window.Batch.building/isChecked/clearChecks`, a `batch-progress` event redraws the list). There is no floating progress button any more: the library rows are the progress.

**Import:** the library button asks one document or several. In the editor, **Import document** sits in the top bar beside the notification bell (it used to be in the formatting toolbar). In the editor, a page that already has content asks Replace current page / Save to draft / Exit without saving. While one document is imported, a blue bar with a moving loading bar appears at the top of the page ("Importing <file>... the AI is laying out the page") and the page below is dimmed and held still; it clears when the import ends or fails. The AI labels lines; code builds the page and never rewrites wording; flagged points get Approve or Deny. The AI's ideas for **format** (same words, added bold, lists, links) and **copy** (changed words) come back as `suggestions`, listed in an expandable blue bar at the top of the editor (a yellow bar under it lists the points the AI flagged; both start closed; no pop-up). Each suggestion's main button says what it does and is colour-coded (**Add** blue, **Replace** amber, **Remove** red; green stays for Live); nothing changes until it is used. There is no Deny: a plain black **×** (no circle) dismisses a suggestion, leaving the page as it is and greying the row. A suggestion that claims to be format but changes a word is shown as copy. The import **always** suggests a title and a description when the page has none (the AI is told to; if it leaves one out the editor asks once more, `addMissingOpeners` in `app.js`), and those two are always first in the list, title then description. Suggestions are of five kinds: **Format**, **Copy** (including copy that clashes with the style guide, which is sent to the AI for this purpose only), **Add** (a title or a description, when the page has none) and **Remove** (ancillary, redundant or leftover items such as a date, owner line, revision table or something that only repeats another block) and **Combine** (sections merged into one place: a "Scope" or "Purpose" section used as the description, listing its heading and paragraph as `sources` that are removed when it is used, or repeated blocks merged into the one to keep; amber like Replace; a combine into the title or description sorts with the missing-title/description suggestions and replaces a plain add for the same place; one Undo puts back the text and every removed block). After a decision (applied or dismissed), **Undo** (a counter-clockwise arrow) puts the suggestion back to undecided (an applied one restores the old text). The suggestions exist only for the first session after the import: they are not saved with the draft, so a reopened draft (or a submitted or live page) never shows them. Each bar has its arrow on the left and a black **×** on the right that removes the bar; removing the suggestions while some are still undecided asks first, and once all are handled it removes them with no prompt. Batch import ignores them.

**Draft as response for client:** under a covered answer in Ask a question (employees only, never in the public view) a **Draft as response for client** button asks the AI to turn the answer into a short email reply for a client, from the page only: the answer (short numbered steps if the page has them) and an offer to help; anything internal is left out. The reply never contains [brackets] or placeholders (a bracket the AI still writes is taken out): only what would otherwise have been a bracket (something the support person must confirm because it applies to some clients and not others, at most two short lines, usually none; never what was left out) is listed **under** the box in a yellow "Check before you send" list, so it is never copied by accident. On a **public (Client-Safe) page** the reply ends with "For more information, please see our article, “Title”." where the title is a **text link** to the public page (the box is rich: **Copy** puts both HTML and plain text on the clipboard, so pasting into an email keeps the link as words; the plain-text version shows the address in brackets). **Tone and shape come from `guidelines/client-reply-guidelines.md`**: edit it and the next draft changes (the request carries `guide: 'client-reply'`; `/api/ai/json` prepends the file). No greeting, sign-off or subject line (the support person adds those). It shows an editable text with **Copy** and **Draft again** and a black **×** that closes the box; nothing is sent from the wiki. On an Internal-Only page the note warns to check that nothing internal goes to the client. Untested against the real AI.

**Search:** its own page, nothing is searched until Enter or the search button. **Choosing a suggestion searches at once** (arrow keys only put each suggestion in the box; Enter or the button searches what is in it). A search opens a **results page** (`#/search/<words>`) with a slim **light, sticky** header like the page view's: the navy logo (it goes back to the start page) with the search box beside it, then the filters directly under it, the same width (on the start page the box and filters are both 960px). **Like Google, the start page is only the search box: no filters there.** (Filters: Team, Owner (signed-in only, not shown to the public), Visibility (not public), Updated, Order, Exclude expired pages; "Where it lives" was replaced by Owner.) On a results page a **Filters pill** sits beside the search box, outside it on the right; the filter row ends with an **Exclude expired pages** tick box (it also shows as a pill, and is saved with the search); the filters stay hidden until it is used (they open by themselves when any are chosen). **The filters are part of the search:** on the start page choosing them shows nothing until you search, and they go with the search to the results page; on the results page changing one re-runs the search. They sit on one line (Team, Where it lives, Visibility, Updated, Order), then the chosen filters as pills below them. **The start page's filters work the same way** (always shown on one line, pills below, no Filter pages button on either page). Every search box on the site has the same 8px rounding (the start page's big box was a pill before). It sticks just under the Wiki bar while the results scroll. Then the results, each in its own container; the search boxes in the page view's left column and the library's top bar also search at once when a suggestion is chosen; the big "How Can We Help?" start page is only for the start. Suggestions are suggested searches. The lead's Search review shows what people searched, what found nothing, and questions a page could not answer.

## 7. The Node server

The server has the same rules and routes as the browser version, because both use `workflow.cjs`: library, versions, review, live-page review actions, owner republishing, soft delete and trash, the "signed in, no team" read-only access, search log, public routes, import and AI.

- **Housekeeping** (start-up and every 6 hours): removes trash older than 30 days, queues a warning to the lead 3 days before a page leaves the trash, queues expiry emails (owner at 15 days, owner and lead at expiry), each once.
- **Roster:** edits on the Team and roles screen are saved to `TEAMS_DIR` (`/data/teams` in the container, seeded from the bundled `teams/` on first use), so they survive replacing the container.
- **Emails** are written to `drafts/outbox/` as JSON (to, subject, text, kind, pageId). Nothing is sent.
- **Not on the server yet:** several departments (it uses one team), Admin creating a draft in another department, import example outlines, flag decisions, and backups that include the trash.

## 8. Notifications

The bell shows (lead): waiting for review, deletion requests, pages an owner republished (7 days), expiring and expired. (Owner): changes requested, expiring and expired. **No email is sent anywhere yet**; the copy and the rules are in `notifications.md` and the server queues them.

## 9. Accessibility

axe-core (WCAG 2 A and AA plus best practice) found and we fixed contrast problems, unlabelled regions and empty table headings; it now reports 0 on the library (owner and lead), landing, live page, editor, review view, bell, alert bar and delete dialog, in light and dark. Keyboard order, focus indicators, Esc and dialog focus are checked. The page does not scroll sideways at 390px or 768px on the library, landing, live page and editor.

**Not checked:** a real screen reader, touch use, zoom to 200-400%, the Admin, Search review and batch import screens, and some dialogs. Automated checks catch only part of the problems, so a manual pass is still needed before launch.

## 10. Open items and decisions

**Sign-in.** For the alpha the server can sit behind the company's sign-in proxy: set `TRUSTED_EMAIL_HEADER` and it trusts the signed-in email the proxy sends (`auth.js`; the roster decides who has a library, anyone else signed in is a reader; `/api/me` tells the browser who it is, and the testing bar is hidden). The prototype's "Acting as" menu is still the default when the setting is off. Tested in `tests/auth-server.test.cjs`. Still to build for the real thing:
- validate the Entra token on every request (replacing the trusted header); match a person by Entra object ID as well as email; Admin from an Entra group or app role;
- a lock screen for anyone not signed in (public pages stay open); the "signed in, no team" access (section 4) then needs no switch: a verified email on no roster simply lands there;
- team membership from the directory (pick an existing account, never free text) with invitations: an invited person cannot receive transferred pages until they accept.

**Changes in a shared draft:** simplified (see section 5): no per-save record, just the "saved by" line and the comparison with the live page.

**Decision: shared drafts stay simple.** The edit lock keeps two people from editing at once, and the yellow "saved by" line tells the next person that someone else saved. The change list with undo, the protected sections with approval, and the "Save changes" bar for setup in-place saving were weighed against how rarely two people edit one draft and the number of states to learn; the first three were removed, the setup Save changes bar stays. Do not rebuild them until real use shows a need.

**Alpha scope: one team.** The alpha is a user test with a single team, so several departments on the Node server, a company-wide related-pages search and Admin creating drafts in another department are **deferred** until after the alpha. The artifact already carries several departments for demonstration.

**Build next (suggested order):**
1. Send the emails (connect the company mail account to `drafts/outbox/`); add the "owner kept" and "restored" ones if wanted.
2. (After the alpha) Several departments on the server, and a company-wide related-pages and search across teams.
3. Manual accessibility pass (screen reader, touch, zoom) and a committed Playwright suite (the browser checks used so far were throwaway scripts).

**Decisions still open:**
- Should an unreviewed or denied flagged import point block going live? (Today it does not.)
- Should Download backup include drafts and the trash?
- Should Ask a question cover the whole wiki, not one page?
- Browser Back inside the editor is not guarded against losing unsaved live-page changes.
- Hidden for now, to come back to: "Where this lives", properties above the title.
- Admin and the lead share the draft-privacy rule: confirm that is right for Admin.

**Unverified:** the AI paths (import labelling, Ask a question, assist) were only tested with stand-in answers because no AI is available in the preview. Dark mode and narrow windows were checked on the main screens only. The Node server's `X-Acting-As` header is unauthenticated.

**Ideas noted for later** (none built): review reminders and "still accurate", search that learns, Teams integration, one source for staff and customers, policy acknowledgement and audit trail, guided page types, change notes and follow a page, context help from the products.

**Documents:** the management summary (`Planet DDS Wiki - what has been built.docx`) predates ownership by person, soft delete, the owner-republish setting and the no-team access; it needs a refresh.


**New page setup:** a team lead starts a new page as its owner; Admin must choose (red). Visibility is red until chosen on every page. On a new page the lead or Admin can switch on *Allow owner to republish* once an owner other than the lead is chosen (it asks first, and is saved with the page the first time it is saved; `setOwnerPublishes` no longer needs a live page).

**Reviewer per page:** the team lead reviews every page by default. Only Admin can choose another reviewer in Page setup (greyed out for everyone else; the server refuses anyone else's change, `reviewer_locked`). The named reviewer can approve and send back that page, sees it in the library once it is submitted, and gets it in their bell. The team lead can always review too. The lead is still told (bell for a week, plus an email on the server) whenever an owner who was allowed to republish changes a live page; the bell notice goes after a week or when the lead clicks it (remembered per person in the browser).

**Browser Back in the editor:** leaving the editor by any route (Back button, a link) with unsaved work now asks the same Leave / Save question as the page's own back button; the editor's address is put back first, so Cancel keeps you where you were. Delete draft and saved/published pages leave without asking. Phone width was checked for the results page: no sideways scroll, filters wrap into two columns (the header stays sticky only on wider screens, on purpose, as open filters would fill the screen).

## For the move to IT's hosting (not needed for the demo or the first alpha)
1. Build the Docker image and run it on a test server (never done).
2. Decide the sign-in with IT: real Entra token checking is not built; only the trusted-header mode (`TRUSTED_EMAIL_HEADER`) exists. Do not host it anywhere reachable except behind that proxy until this is done.
3. Run `docs/AI-first-run-check.md` once an API key exists (the demo uses Claude's built-in AI; the server AI has only been tested with stand-in replies).
4. Email is queued in the outbox only; nothing is sent. Needed only if the alpha team wants emails.
5. Several teams on one server is not supported yet (one team for the alpha).

**Security basics (server):** `security.js` adds a content security policy (own files only, no framing), nosniff and similar headers to every response, and limits AI use to `AI_RATE_LIMIT` requests a minute per person (default 60; answers 429). Checked against the running server: library and editor load with no policy violations. Not yet exercised under the policy: PDF export and Word import (they load their libraries from the server, so they should be fine). Remaining for hosting: backups of `/data`, an activity log, an accessibility check with a screen reader.

**Version history:** lists only released versions (live and archived); a draft, a version in review or one sent back is not history yet, so the dialog just says a newer draft is in progress. A version that is no longer in use says **Archived** (it used to say Replaced).

**Style sheet scale (cleanup):** corner rounding is now 4 / 8 / 12px (plus pills and circles); the stray 3, 6 and 10px values were folded in. Font sizes dropped the 11px and 28px outliers. Narrow-screen breakpoints moved to 640, 860 and 1100px (from seven nearby widths). Compared before and after on the main screens at three widths: only small shifts, and the filters now wrap sooner on tablets. Still loose: about 90 padding combinations and 78 raw colours outside the variables; left alone on purpose.

**One yellow:** the three yellow tints (notes, expiring bars, linked section) are now one (`--warn-bg`, #fff4cc). The warning triangle and the text on yellow share one colour (`--warn-ink`: dark gold #876500 in light mode, gold #f2c230 in dark). Other yellows left separate: the search highlight, the border, and the orange used for "sent back".

**Yellow border:** `--warn-border` is now the yellow text colour mixed 45% into the tint (`color-mix`), so it is built from the same brown (gold in dark mode) instead of being its own colour. Yellows in light mode: tint, search highlight, the dark gold ink #876500 (text, triangle, border), and the orange for "sent back".

**Reds:** the four stray reds (print warning, admin error toast, a fallback colour, a red text) now use the main red (`--danger`, `--danger-soft`). The deletion burgundy is two colours, `--delete-ink` (strong) and `--delete-bg` (tint); its border and side bar are made from them. Light mode: main red 3 + burgundy 2 = 5 reds.

**Red border:** `--danger-border` is now the main red mixed 45% into its tint (same recipe as the yellow border), used by every red box. Light mode reds: main red, its tint, burgundy strong and tint = 4 (the red border and the burgundy border are mixed from these).

**Greens:** removed the unused "go" greens; the Admin Active badge uses the Live pair; the Live text is the dark green (#14703a, readable on the tint); the Live border and the live row side bar are the bright success green (#1fa65a). Light mode greens: that green, the Live tint (#e3f6ea), and the bright success green (#1fa65a, progress bar and check) = 3.

**Blues:** light mode has one main blue, the logo blue #0069dc (`--accent`, `--accent-text`; it was #0a66d8 and #0a5bc4). The blue border is that blue mixed 45% into the tint (`--accent-border`, light and dark). The landing tile text uses the navy. Kept: the tint #d3e6f5, the navy #000f60 (also the In review badge text now; the deeper #0a4fb0 is gone), and the AI purple family. Note: #0069dc on the pale tint is 4.1:1 (just under the 4.5:1 guideline for small text).

**Greys:** removed the unused draft tint; table lines use the normal border (`--border`); the grey avatar and the landing search placeholder use the faint text grey (`--text-faint`; in dark mode the avatar's initials turn dark). Light mode greys: white, #fafafa, #f6f6f6, #f2f2f2 (backgrounds); #e4e4e7, #d4d4d8 (borders); #18181b, #52525b, #6b6b75 (text) = 9. Not touched: three print-only greys and the dark demo bar.

**AI purple:** `--ai-border` is now the purple mixed 45% into its tint (light and dark), like every other coloured border. All coloured boxes in the product now use the same recipe: the strong colour mixed 45% into the tint.

**Uniformity pass (components):** the Page setup selects are all 14px (owner, reviewer and linked member were 13px); Save draft and Export PDF match Publish (14px, 600; Publish now has a transparent 1px border so the heights match); "On this page" on a live page matches the editor (13px, sentence case); the Ask box uses the same 8px corners as every input; the deletion border is 45% like the others. Audit of buttons, inputs, badges and headings across eight pages found no other mismatches except by-design size differences (landing hero, serif titles on live pages).

**Internal only / Public (option B):** the pill has an icon, a tint and plain words: the same dark-on-white pill as Internal only for Public (blue looked like a button, green like Live, teal was tried); a globe or a lock and the words (now "Public" and "Internal", no longer "Internal only") are the only difference, so colour never separates them, a lock on a white pill with dark text and a dark outline for Internal only (it used to say just "Internal"; grey was dropped because it looked switched off). One function, `visibilityPill`, draws it everywhere (library, search results, live page header).
Also fixed: in dark mode the start-page search suggestions were white with pale text and unreadable; the list now keeps dark text next to the white box and follows the theme elsewhere.

**Draft grey:** back to the original: the Draft badge outline and the draft row's side bar both use the standard strong border (`--border-strong`). Two tries (a darker grey, then the text grey) were reverted.

## Questions for the designer
- **Internal vs Public pill.** Kept as it is for now: both are the same dark-on-white pill with a lock ("Internal") or a globe ("Public"). Tried and dropped: blue (looks like a button), green (looks like the Live status), teal (new colour). Ask: should Public be visibly stronger than Internal (a thicker outline, or a solid dark pill) so a public page is never missed? And is the label "Internal" clear enough without "only"?
- **Draft grey.** The Draft badge outline and the draft row's side bar use the standard border grey. Ask whether drafts should be a little stronger next to the other status colours.
- **Colour recipe.** Every coloured box is the strong colour mixed 45% into its tint (deletion burgundy too). Ask whether 45% is the right strength across red, yellow, green, blue and purple.

**Style sheet consolidation (no visual change; 18 before/after screenshots at three widths are pixel-identical):**
- Stacking layers are named (`--z-header` 20 up to `--z-toast` 80); 1 to 5 stay local to a component.
- One monospace stack (`--font-mono`; inline code now uses it instead of Courier New).
- The type scale has names (`--fs-xs` 12px up to `--fs-6xl` 56px); all 345 plain pixel font sizes use them.
- The coloured bar on a library row is drawn by one rule (`--row-bar`); each status only picks the colour.
- 40 rules and 3 selector lists for classes nothing uses any more were deleted (about 4.6 KB).
- Still to do if wanted: merge the 220 or so selectors defined more than once, snap the odd spacing values (6, 10, 14px) to the 4px pattern, and use `light-dark()` so each colour is written once instead of three times.

**Spacing snap:** the odd spacing values 3, 5, 10 and 14px (21 declarations) moved to the 4px pattern (4, 4, 12, 16). The 6px values were left alone on purpose: snapping them to 8px stretched "On this page" on a live page, which had been tuned to match the editor. Before/after screenshots differ only by 2px nudges (the Ask card title, the toggle and its label). Remaining spacing values not on the 4px grid: 1px and 2px hairlines, and 6px.

**Colours written once (`light-dark()`):** each themed colour setting is now one line, `--x: light-dark(<light>, <dark>)`, instead of three copies (light, the device's dark preference, the manual dark switch). `color-scheme: light dark` follows the device; `:root[data-theme="light"|"dark"]` forces one. Checked: 18 screenshots each in light and dark are pixel-identical to before, and forcing a theme overrides the device in both directions. Needs a browser from 2024 or later (Chrome/Edge 123, Safari 17.5, Firefox 120); in an older one every themed colour would be missing. The remaining 13 dark-mode rules are for particular components, not colour settings.

**Spacing names:** a spacing scale (`--space-1` to `--space-6` = 4, 8, 12, 16, 24, 32px) and two named paddings (`--pad-compact` = 8px 12px for inputs, chips and menu rows; `--pad-card` = 12px 16px for cards, bars and banners). All 898 plain 4/8/12/16/24/32px values in padding, margin and gap use them; 70 paddings use the two named ones. 14 near-miss paddings were folded onto the common ones (16px 16px, 12px 12px, 8px 8px, 6px 12px, 6px 16px). Left raw on purpose: 1px and 2px hairlines, 6px, negative margins, anything inside calc()/max(), and the printing rules in pt. Checked: screenshots of the main screens in light and dark, and of the batch import screen, are pixel-identical to before. New rules should use the names.

**Public banner removed:** the pill beside "Updated" is the only marker of a public page (the banner was redundant).
**Panel padding:** the big content cards (Page setup, the Ask card, the batch card, the landing tiles) share `--pad-panel` (24px all round). The Ask card and batch card are 8px taller than before; the others did not change. The two sidebar cards (On this page, Related pages) keep their own smaller padding.

**Wording:** the action is now "Submit for approval" (button, confirmation, notices, version history note "Submitted for approval by…"). The status words stay as they were: "In review", the "For review" tab, "waiting for your review", and the lead's Review button.

**Batch uploads must be reviewed first:** a draft made by batch upload is held until someone has opened it. Until then its library row shows **Review Imported Document** (opens the editor) instead of Edit and Submit for approval, and the lead's Publish is not offered; the server also refuses `submit` and `publish` (`review_needed`). Opening it in the editor shows the import notes at the top exactly as after an individual upload (the AI's suggestions to apply or dismiss, and the points to check) and counts as the review; from then on the row shows the usual buttons. How: the batch saves the import record with `needsReview: true` and the AI's raw suggestions (`pending`); `workflow.cjs` `importReviewPending` / `markImportReviewed` (owner or lead only; the browser cannot clear the flag by re-saving the record); `POST /api/library/pages/:id/import-reviewed`; `PageEditor.showImportNotes(record)`. Individual uploads are not held (the person is already in the editor). The notes stay in the Version history afterwards, as before.

**Batch uploads now get the same AI suggestions as a single document:** the batch lays the page out with its own rules (the text is copied, never rewritten), so it used to ask the AI for nothing else and the review had no suggestions to show. Now each draft is also sent to the AI as an already-built page (`PageEditor.suggestForResult` in the browser; `POST /api/import/suggestions` and `suggestForPage` in `importer.js` on the server), using the same rules, style guide and limits as a single import: title or description to add, copy to fix, leftovers to remove, sections to combine, and the points to check. They are saved with the import record (`pending`) and shown when the draft is opened with **Review Imported Document**. One extra AI request per document. If the AI cannot be reached the draft is still created, with no suggestions. Tested end to end with a stand-in AI (a real two-file batch upload, then opening a draft); not run against the real AI.
Opening a batch draft with **Review Imported Document** shows both import bars already open (suggestions and points to check); after an individual upload they still start closed.

**Suggestions never fail quietly:** if the AI cannot be asked while a batch draft is created, the draft's points to check say so and why ("The AI could not look for suggestions (…). It will try again when you open this draft."). Opening a batch draft that has no suggestions (the request failed, or the draft is from before batches asked for them) asks the AI right then, about the page as it stands in the editor (`PageEditor.suggestForOpenPage`), shows a notice ("The AI is looking for suggestions…", then how many it found, none, or why it could not), and shows them like an individual import's. Tested with an AI that fails during the batch and works at review.

**Import: Related Pages and automatic style fixes (single and batch):**
- A **"Related pages" / "Related articles" / "Related links" / "See also"** section is always flagged for removal: the AI is told to (its heading as the target, the rest of the section as `sources`), and the editor also finds such a heading itself if the AI missed it and offers one Remove for the heading and everything under it up to the next heading of the same or a higher level (the wiki has its own related-pages box). Nothing is removed until the person clicks Remove; Undo puts it back.
- **Small style fixes are applied automatically** when only capitalization or punctuation changes. The AI marks these `kind: "style"` (up to 20, in addition to the usual 12 suggestions); the editor applies one only if every word is unchanged (`sameWordsIgnoringStyle`: same words in the same order, ignoring case and punctuation at the edges of each word). A "style" suggestion that changes a word (for example e-mail to email, a number, a name) is shown as a normal suggestion to approve. Each automatic fix stays listed as Applied with Undo, the bar says "N style fixes applied automatically", and the import record keeps them.
- The flagged-points bar is called **Import Notes · N points to check** (it used to say "flagged by the AI"). It stays closed unless clicked; the AI suggestions open on a first batch review and stay closed after an individual upload.
- Tested with a stand-in AI: a capitalization-only fix applied by itself, a "style" fix that changed e-mail to email was held for approval, a Related Pages section with two blocks under it got one Remove. Not run against the real AI. Add to `docs/AI-first-run-check.md` when there is a key: check a Word file with a Related Pages section and a heading in Title Case.

**Owner, review date and version history sections are flagged too (single and batch):** a heading such as "Owner and Review Date", "Document control", "Document history", "Revision history", "Version history" or "Change log" is offered for removal together with the tables directly under it (only tables: whatever follows is the document's own content). A table on its own is flagged when it looks like a revision history (version, date and author or summary columns) or like a block of owner, approver and date details (two or more of: policy or document owner, approved by, effective date, next review date, last reviewed). The AI instructions and `guidelines/import-guidelines.md` say the same, so the AI flags them too; the editor's own check catches what it misses. Nothing is removed until the person clicks Remove, and Undo puts it back. Tested with the example from a real import (heading, a Field/Detail table of owner and dates, a Version/Date/Author/Summary table, and paragraphs around them): one Remove for the heading and both tables, and the paragraphs stay.

**Fix: removing a flagged section removes its content too.** The AI often flags only the heading ("Related Pages", "Owner and Review Date"), and the editor used to take its card as it was, so only the heading went. Now the built-in check always adds the content under a matching heading to the AI's card (up to the next heading of the same or a higher level), and an AI "remove" that lists `sources` removes those blocks with it. For the owner and review section the content is the tables and short lines about the owner, approval, dates or versions (up to 160 characters); the first block that is anything else stays. Checked by clicking Remove on four cases: the AI flags only a Related Pages heading, only an Owner and Review Date heading (with two tables and a short owner line), a See also heading with its sources listed, and no AI suggestion at all. In each, the section is gone and the headings and paragraphs around it are kept.

**Draft pill on the page view:** the "Not live yet" pill is gone. A page that is not live shows its status as a pill (Draft, In review, Sent back or Unpublished, the same pills as the library) just to the left of the Internal / Public pill, beside "Updated …". Live pages show only Internal / Public, as before.

**Line heights are named:** `--lh-none` 1 (icons, single glyphs), `--lh-display` 1.1 (the biggest headings), `--lh-tight` 1.25 (headings), `--lh-normal` 1.4 (interface text), `--lh-relaxed` 1.5 (reading text). The 60 unitless values (nineteen different ones before: 1, 1.08, 1.15, 1.2, 1.25, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55, 1.6) now use them, each moved to the nearest. Fixed pixel line heights (used to centre text in a set-height button) and the print rules are left as they were. Compared before and after on the main screens at three widths: the editor is identical; the others shift by about a pixel (the hint line under the library search is 1px shorter). Still to do for type: three font weights instead of four, and one letter-spacing for uppercase labels.

**Three font weights:** Inter now uses 400 (regular), 600 (semibold) and 700 (bold). The 500 weight (25 rules: secondary buttons, chips, field labels, pills, links, the nav) became 400, chosen after comparing 500 to 400, 500 to 600 and 600 to 700 on the main screens (400 changed the screens least and keeps secondary buttons lighter than the semibold main ones); the Inter 500 font file was removed. The serif page title keeps its own 500. Uppercase labels share one letter spacing (0.06em; three 0.04em ones joined it).
**In Review lock** in a library row is greyed out (grey fill, grey text, grey border): the owner cannot act on a page that is in review. The "In review" status badge is still blue.

**Greyed out looks the same everywhere:** `--disabled-bg`, `--disabled-ink` and `--disabled-border` (each the normal colour faded 30% into the surface, matching how the Team field has always looked) are used by every greyed element, with no opacity trick: a disabled select or input (Team, Reviewer, a locked Owner), the read-only view's setup fields, disabled buttons (Save draft, Submit for approval, Delete draft, AI assist, the section AI buttons, a dialog's OK), the toolbar icon buttons, the greyed Allow owner to republish toggle and its label, and the In Review lock in a library row. Checked by reading the computed colours of every disabled element on the new-page, library and edit screens (all identical, opacity 1) and by screenshots in light and dark. New disabled things should use these three settings.
**"Related pages" heading** on a live page is sentence case and 13px, like "On this page".

**13px is gone from the type scale** (`--fs-sm` removed). The 116 declarations that used it moved to 12px (`--fs-xs`: captions, hints, dates, counts, meta lines, field labels, the testing bar, the saved-status and the greyed reviewer) or 14px (`--fs-md`: buttons and chips, links, inputs, headings of cards and side columns, card and list text). Rule used: faded or uppercase text went to 12px, everything else to 14px, with a short list of faded items that are real reading text kept at 14px (step text, outline and TOC links, chips, search snippets, import notes). The scale is now 12, 14, 15, 16, 18, 22, 26, 40, 56px. Compared before and after on the main screens at three widths: no layout breaks; the testing bar fits on one line at tablet width, which moves the page up a few pixels there.

**Cancel review:** for a page waiting for approval, the owner's "..." menu no longer offers Request deletion; it offers **Cancel review** (in red, with a short confirmation, then the version goes back to a draft the owner can edit and submit again; the rule is `withdraw`, now offered to the person who submitted it as well as to the lead). The lead's Withdraw button in the page view is also called Cancel review. The status reads **In review** for everyone (a "Ready for review" wording for the reviewer was tried and reverted). Tested: the owner sees In review and Cancel review, cancelling returns the row to Draft with Submit for approval, Edit and Delete.

**Style sheet streamlined (pass 1):** removed 237 declarations that were written and then overridden by a later rule with the identical selector (the earlier one did nothing), and the rules that became empty: 215 KB to 207 KB. Checked with 36 before/after screenshots (six screens, three widths, light and dark): zero differing pixels.

**Style sheet streamlined (pass 2), no visual change:** corner radii are named (`--radius-sm` 4px, `--radius-md` 8px, `--radius-card` 12px, `--radius-pill`, `--radius-dialog`; the duplicate `--radius-block` was folded into card) and the 154 plain values use them; dimmed things share `--dim` (0.55; it replaces 0.45, 0.5, 0.55 and 0.6); every control's keyboard focus ring is `--focus-ring` (2px in the icon blue; it was 2px or 3px, and the accent or icon blue, which differed in dark mode); transitions use `--t-fast` (.15s) and `--t-slow` (.25s); five hover fills that used the fixed brand tint now use the theme-aware soft blue; raw white values use `--white`. Checked with 36 screenshots, light and dark: zero differing pixels (focus rings and hover fills are not in the screenshots, so those two were checked in the code only).
Left as they are, on purpose: about 230 rules that share an identical body with another rule (merging them risks changing which rule wins), the one-off shadows, the 1 to 5 stacking values local to a component, and the print rules.

## Designer style preview
`npm run build:preview` builds `dist/wiki-style-preview.html` from `styles.css` + `preview/gallery.{css,html,js}`: every UI element with live controls (colours, type, corners, spacing, fonts), notes per section, saved to the artifact db doc `design/current`, plus an Export (change list + `:root` CSS override block). Published as a separate Claude artifact.

## Unpublished folded into Draft
Unpublishing still pulls a live page down at once (history keeps 'Unpublished by'), but the library now shows the page as Draft. No separate Unpublished badge.

## Merged colours
--text-faint folded into --text-muted (#52525b / #b4b4bd) and --border-strong into --border (#d4d4d8 / #3d4048). One secondary text colour and one line colour everywhere.


## Deletion bar = expired red
--delete-ink/--delete-bg now point at --danger/--danger-soft, so the deletion bar and badge use the same red as expired (two fewer swatches).

## Sent back bar = expiring yellow
.lib-bar.is-orange now has the same edge as .is-yellow (--warn-border). The row's left bar for sent-back pages is still the orange --warn-icon.

## Orange only for notes
--warn-icon (orange) is now only the note icon/outline colour. The Sent back badge text, the sent-back row bar and the batch duplicate text use --warn-ink (gold).

## Greyed-out outline thickness
Removed the extra inset 1px shadow on disabled .submit-btn/.secondary-btn (it doubled the outline to 2px). Disabled buttons now have the same 1px outline as enabled ones.

## Notifications: waiting for approval
Items under 'Waiting for your approval' in the bell list use .notify-item.is-waiting: light blue fill (--accent-soft) with a medium blue outline (--accent-border).

## Style guide decisions applied to the style sheet
- Warning text/edges: burnt orange (--warn-ink #a64b08 / dark #f4a14f); --warn-icon now = --warn-ink.
- --surface-muted light is #f6f6f6 (the page background colour); --code-bg = --surface-muted; --code-text = navy in light (dark unchanged); --mark-bg = --warn-bg in light.
- Imported: no separate status. A batch-uploaded draft nobody has reviewed shows Draft, and its row button "Review Imported Document" is yellow (.row-btn-imported). (An Imported badge was tried and removed as redundant.)
- The designer preview no longer carries proposals: it reads the real style sheet.

## Import suggestions fold up
An applied or dismissed AI suggestion card collapses (.is-collapsed) to its description, Applied/Dismissed and Undo; clicking the description shows Now/Suggested again (.is-open). Combine is green (--live-*).

## Visibility is required to save a draft
- A draft cannot be saved without a visibility (server: `visibility_required` in `createPage` and `saveDraft`; editor: Save draft stays greyed until one is chosen, autosave waits). The only exception is a batch-imported document that is still waiting for its review (`importReviewPending`, or `createPage(..., { importing: true })`); the import creates it with visibility "Not set". Opening it for review marks it reviewed, after which it needs a visibility like any other draft.
- The multi-document import no longer asks for a visibility (the "Set the visibility of every document" shortcut and the per-document dropdown are gone).

## Orange bar for imports to review
A library row for an imported draft waiting for review gets .is-import-pending: the left bar is --warn-border (the lighter yellow, the same as the Review Imported Document outline).

## Batch import: one screen
The file-selection screen ("2. Name your documents") now carries everything: each file gets an editable name (found from the file's own title at once, then the AI's suggestion unless the person has typed their own), a "Holds several documents" box and, for the team lead, an owner. **Import** replaces Continue and goes straight to making the drafts; the separate review screen is no longer used for file uploads (pasted text still uses the scan and review screens). Files marked as holding several documents are split and named by the AI at import. Notes (images not imported, AI unavailable, files left out) now show on the "Creating drafts" screen. Tested with a .md and a .txt file offline: names fill in, a renamed title is used, drafts appear in the library. The AI naming itself has not been run (no AI in the test browser).

## AI suggestions: 'Already gone' and green Replace
Clicking Remove/Replace/Add on a suggestion whose section is no longer on the page (another suggestion already removed or replaced it, or the person deleted it) used to read 'Dismissed'; it now reads 'Already gone from the page'. Replace is green like Combine.

## Public label, and "allow owner to republish" on public pages
- The Visibility choice says **Public** (it said Client-safe); the stored value is still `Client-Safe`. The library's visibility filter also says Public.
- The team lead can now allow the owner to republish a **public** page too (the lead decides page by page). Before, a public page always needed review and the toggle was greyed out. The owner still cannot change the owner or visibility that way (publishing needs the visibility to match the live page), and changing a page's visibility still clears the opt-in. Tests updated.

## Review goes straight to the editor
For a page waiting for the team lead, Review (library row, 'Waiting for your approval' list and the bell) opens the editor ready to edit (#/edit), with Publish and Request changes in the blue bar, instead of the locked read-only view. An expired or expiring LIVE page still opens the read-only review view (Edit / Request changes / Approve (no changes needed)).

## Allow owner to republish before publishing
The team lead can now set 'Allow owner to republish' on a saved draft that is not live yet (before: only on a brand-new unsaved page or once live). The first-publish question is skipped when it is already on.

## Status badges never wrap
.badge has white-space: nowrap, so 'In review' and 'Deletion requested' stay on one line in a narrow Status column.

## Removing a section no longer takes the table above it
The AI numbers blocks its own way, so the 'sources' it listed for a removal could land on the block above the heading (the table under Troubleshooting). A section removal now only takes blocks that come after its heading, up to the next heading of the same or higher level; for Related pages / See also / owner-and-review sections the page's own detection replaces the AI's list. Reproduced with wrong sources before the fix (table removed), kept after.

## No numbered lists in text fields
The formatting bar has no Numbered list button and typing '1. ' no longer starts a list (a numbered sequence is a Step). Bulleted lists stay. Text that already contains '1. ' lines (older pages, imports) still displays as a numbered list, so nothing is lost.

## Step note/warning/code buttons at the bottom
The + Note / + Warning / + Code Snippet buttons now sit under the step's content (they were above its title) and appear while the step is selected. The + in them is lifted 1px so the label is centred in the pill (measured: within half a pixel).

## No underline
The formatting bar is Bold, Italic, Bulleted list, Link. Underline is gone (button, Ctrl+U in paragraph fields, and it is no longer saved); older text with <u> shows without it. Links stay underlined as links.

## Everyone can tick their drafts to delete
On the Your drafts tab every person (not just the team lead) gets tick boxes on their own never-live drafts, a select-all box in the header and a small bar with '<n> selected', Delete and Clear. Delete asks first and moves the pages to Recently deleted (30 days), like the single Delete. The team lead keeps the full bulk bar (publish, owner, visibility) on every tab. Live pages and live-edit drafts have no box (deleting live pages still needs a request).

## Import: no Markdown symbols in titles
A document's bold or a '>' inside a step title or heading used to show as raw Markdown ('Select **Settings \> Notifications**.') because titles and headings are plain text. importResultToSections now turns **bold**, _italic_, links and backslash escapes back into plain words for the page title, step titles and headings. (Found with the 'How to View Website Analytics (messy)' .docx; after the fix none of its fields show stray symbols.) The bold itself is not kept in a step title.

## Review of an expiring/expired page = the live page view
Review on a live page that is expiring soon or expired (library row, the bars) now opens the reader's view of the page (#/preview/<id>), not the locked editor. The bottom bar has Edit, Approve (no changes needed) and, for the team lead, Request changes (shown only while nobody has an unsaved change in progress). Pages waiting for the lead's approval still open the editor. The old read-only review view (#/view) remains for older versions.

## Publish: no file download, and it asks first
Publishing (the row menu, the editor's Publish, the review view's Publish, bulk Publish) no longer saves a .txt copy and first asks 'Publish this page?' (it says whether the page is public). Cancelling changes nothing (the editor publish returns null before saving). Approve in the review view is unchanged.

## Review of expiring pages for owners
The owner (not only the lead) now gets the page view with Edit and Approve (no changes needed) when they click Review on their expiring or expired page (the owner check used the wrong key before, so the bar was empty and Review looked like it did nothing). Approve restarts the 180 days at once with no team lead approval (the lead is emailed); Edit opens a draft the owner sends for approval. Request changes is no longer in this bar (it stays on pages waiting for approval).

## No 'drafts created' results page
After Import the person lands in the library, which shows the drafts being built (greyed, with progress) and then the finished drafts. The 'N drafts created' results page (with every draft's flagged points) is gone: the points are on each imported draft (Import Notes), so coming back to the batch screen shows a fresh upload page. A document that fails still shows in the library as a failed row with its error until the library is left.

## Autosave everywhere (content changes only)
Drafts of live pages now autosave too, but only after a change to the page's CONTENT; changes to the page setup (owner, visibility, linked people) keep their own Save changes, and just opening Edit saves nothing, so no draft is created by clicking Edit. A new page saves itself once it has a title and a visibility; until then the status says what it is waiting for ('Unsaved · choose a visibility to start saving automatically'). The 'not saved automatically' banner is gone; the leave-without-saving prompt remains for the last few seconds of changes. Tested: Edit click + autosave leaves the draft unchanged; a setup change does too; a content change makes it a saved draft.

## Titles without a 'Page 1:' label
A document in a file of several is titled without the label that numbers it ('Page 1 (Feature Template Structure): On-Page SEO (Website)' becomes 'On-Page SEO (Website)'): the scan prompt says so, and Core.cleanTitle also cleans the AI's titles, the heading split, the file-screen name suggestion and the page title (the labelled first line becomes the title, so no leftover heading). The single-document import guideline has the same rule. The AI itself was not run here (no AI in the test browser); the clean-up is code, with tests.

## ODT tables keep their rows and columns
An .odt table was read as one cell holding all of its text ('| Policy Owner[Name /Department]Approved By... |'). The ODT reader now keeps each row and cell (header row first, repeated cells written out, empty trailing cells dropped, several paragraphs in a cell joined with '; '). Found with the 'Web Documentation Pages' .odt (7 tables; all now come in with their grid). Word (.docx) tables were not affected.

## No 'allow owner to republish' question at first publish
Removed the follow-up question the team lead got right after publishing a page for the first time (isFirstInternalPublish / offerOwnerPublishing). The toggle 'Allow owner to republish' in Page setup is the only place to set it (it can be set before publishing).

## Add-block menu order
The add-block popup is two columns read top to bottom: Heading, Text, Step, Image | Table, Note, Warning, Code (DOM order changed with grid-auto-flow: column, so the arrow keys follow the same order). The toolbar row above the editor is unchanged.

## Heading levels greyed out when they cannot go there
In the add-block menu the heading levels that would skip a level (for example H3 straight after H1, or anything but H1 on an empty page) were marked unavailable but their sample text and tag stayed black, so they looked usable. They now use the standard greyed-out text colour (--disabled-ink).

## A + line under the last block too
Every block now has its + insert line, including the last block above the 'Add block' button (it used to be removed as 'redundant'). removeRedundantInserters only drops a line directly BELOW the Add block button and double lines; layoutContent no longer skips the line above the button.

## Banners stay until dismissed; change requests
- The AI suggestions bar and the Import Notes bar start closed and now show every time the draft is opened, until the creator dismisses each with its X or the page is submitted for approval (workflow.submit sets dismissedSuggestions/dismissedPoints on the import record). A dismissed suggestion card stays dismissed (import record 'suppressed' keys); suggestions already applied no longer show (they change nothing). Single-document imports now keep their AI suggestions (record.pending) so they can be shown again too.
- When the team lead sends a page back, the note shows in a yellow bar (same colour as Import Notes) with an X, every time the page is opened until the creator dismisses it (kept in this browser, per person/page/version) or submits again. In the library the owner's button on that row is a yellow 'Review Change Request' (row-btn-imported), opening the editor.

## An import is reviewed only once saved with a visibility; no 'saved changes' notice on requested changes
- Opening an imported draft no longer marks it reviewed. It stays Imported (yellow bar and 'Review Imported Document' button in the library, submit/publish blocked) until it is saved with a visibility chosen (workflow.saveDraft sets reviewedAt/By then). The AI is asked for suggestions on first open only (record.suggestionsAsked).
- A page sent back with changes requested no longer shows the '<name> saved changes to this draft' notice (the yellow change-request bar says what to do).

## Sent back works like an import to review
A page sent back with changes requested shows only a yellow 'Review Change Request' button (no Submit for approval) and the same lighter-yellow left bar as an imported document ('needs review'), until something on the page has been changed. The editor's Submit for approval is greyed ('Change something on the page first') until then, and the server refuses it (no_changes). Once the text differs, the row is a normal draft: grey bar, Submit for approval and Edit. (workflow: version.sentBackText, summary.changeRequestPending, changeRequestUnchanged.)

## What changed since the page was sent back (for the team lead)
When a sent-back page is resubmitted, the lead's Review (editor) shows a blue bar at the top: '<author> resubmitted this · N changes since you asked for changes', with each change as Was / Now (title, description and blocks, via Workflow.diffContent against version.sentBackText). The server returns it to leads only (getVersion.resubmitted = Workflow.resubmittedChanges). Not shown to the owner.

## AI suggestions on headings, and the resubmitted bar is an accordion
- Applying an AI suggestion to a heading deleted it when the AI answered with a title and no text (applySuggestion set the field to an empty text). It now uses the text, else the title, and never writes an empty replacement.
- The 'resubmitted this' bar for the lead starts closed like the other accordions.

The 'resubmitted this' bar has an X like the other banners: it hides the list for that resubmission (kept in this browser per person, page, version and resubmission time).

## Import Suggestions vs Import Notes
- The blue bar is 'Import Suggestions' (it said 'AI suggestions'). The yellow bar is just 'Import Notes' (no '9 points to check' count): general notes on how the document was read.
- A line that is still a template placeholder ('Owner: [Name / Department]') is now an Import Suggestion (remove it) instead of an Import Note (batch-core no longer writes that note; the editor adds the removal suggestion). The import guideline tells the AI that actions on the page are suggestions, never flagged points.

## Approve (no changes needed) goes back to the library
After approving an expiring or expired page with no changes, the person is taken back to the library, where the page reads Updated 'today' and is no longer expiring (it counts as an update: its 180 days restart).

## A separate AI pass for capitalization and punctuation
The main import prompt did many jobs and was patchy about style fixes. After it, suggestForResult now runs styleFixesFor: a narrow AI call that only fixes the capitalization/punctuation of the page title, headings and step titles (sentence case, no period, names and acronyms kept; the page text is given so names are recognised). Each fix is checked in code (same words in the same order, else dropped) and offered as an ordinary 'style' suggestion, which applies automatically. Targets another suggestion already covers are skipped. Tested with a stand-in AI (the real AI was not run).

The separate style pass (styleFixesFor) also runs after an individual document import (the editor's Import document, both the Claude-hosted and the server path), not only in batch imports. Tested with a stand-in AI.
