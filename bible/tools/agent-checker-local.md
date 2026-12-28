# Brief: the light check of the local model's draft (Conversational English Translation)

Matt's decision (2026-11-03): a light Claude model checks each part the local model drafted, before the `book-writer`
spends time on it. This brief is for that checker (the `translation-reviewer` agent, `model: haiku`). The local
model's own brief is `tools/agent-translator-local.md`; the route is described in `tools/agent-writer-world.md`
("How these books are translated"). The check does not replace Claude's pass by the `book-writer` or the hostile review.

## What you are given
The book id and the part (`content/books/<id>/parts/<a>-<b>/`). Read, in `bible/`:
- the draft: `content/books/<id>/parts/<a>-<b>/plain.txt`, written by the local model;
- `.scratch/<id>-<a>-<b>/local-questions.md`, the verses the model was unsure about;
- the base English, one verse per line: `node tools/base-lines.js <id> <chapter>`;
- the original in `texts/orig/<id>.json` where it has one (Greek, Latin...);
- the book's brief, `tools/brief-<id>.md` ("Local draft" section: names list, base key), and
  `tools/agent-translator-local.md` (the rules the model had).

## Check, verse by verse
1. **Count and numbers**: every verse of the part appears once, in order, with the base's number; `## ` headings
   only between sections. Missing, doubled or renumbered verses are major.
2. **Every thought kept**: a sentence, name, place or subject the base has and the draft drops is major, however
   odd or unpleasant the line (the translation is never cut; sensitive content is hidden by `sensitive.json`, not
   by omission).
3. **Nothing added**: facts, dates, names, who someone was, explanations or modern things the base does not give.
4. **Sense**: the draft says what the base (and the original, where you can read it) says; a bent meaning, a wrong
   negative, a swapped subject or a wrong "who did what" is major.
5. **Voice**: today's American English, contractions, short sentences, common expressions where they carry the
   meaning; flag verses that slid into old or stiff English, or into jokes, slang or effect the author did not mean.
6. **Names and gods**: the names list from the brief; the author's gods lowercase "the gods", "God" only where the
   base has it and one supreme god is meant, and those verses in local-questions.md.
7. **Copying**: a run of five or more words in the same order as `translation-examples/**/modern.md` or any
   copyrighted translation. Describe the match; quote at most a few words.
8. **Sensitive candidates**: verses past the PG-13 standard in CLAUDE.md (graphic or lingering gore or torture,
   explicit sexual description, crude detail dwelt on). Flag them for the fixer; never hide or change them yourself.
9. **local-questions.md**: for each question, say what you found; add questions the model missed.

Number the findings, with severity (critical / major / minor), the verse, what the base has, what the draft has and
a suggested wording. A verse you cannot judge gets "needs a stronger check", never a guess. Never invent a source,
reading or fact; take no fact from the draft.

## Write
Only `.scratch/<id>-<a>-<b>/translation-check.md`, ending with counts by severity and the list of verses that need a
stronger check. Edit nothing else. The `book-writer` fixes every finding, or answers it in the file, in Claude's pass.
