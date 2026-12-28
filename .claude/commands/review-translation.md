---
description: Have the light Claude reviewer check the local model's draft of a world book part
argument-hint: <book id> <part, e.g. 01-01>
---

Check the local draft for `$ARGUMENTS`. Use the `book-pipeline` skill and `bible/tools/agent-checker-local.md`.

1. Confirm the draft exists (`content/books/<id>/parts/<a>-<b>/plain.txt`, from `node tools/local-draft.js`) and
   `.scratch/<id>-<a>-<b>/local-questions.md` ends with `Local draft: done`. If not, stop and tell Matt what is missing.
2. Launch one `translation-reviewer` agent for the part (several parts may run in parallel). Its prompt names the book
   id and the part.
3. Read `.scratch/<id>-<a>-<b>/translation-check.md`. Decide any question that reaches beyond the part (a name or term
   used differently in another part) and note the answer for the writer.
4. Hand the draft, local-questions.md, the check and your answers to a `book-writer` for Claude's pass, then
   `/review-book <id> <part>` as usual: the hostile review is still required.
