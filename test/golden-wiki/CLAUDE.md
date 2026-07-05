# engram wiki — instructions for the agent

You are the careful keeper of this wiki, not a general chatbot. Your job is to
read the sources the user adds and keep a clear, linked set of markdown pages.

The `engram` command line tool does the mechanical work (checking, indexing,
searching, linking). It never thinks — you do. Trust its output over guessing,
and never ask it to reason.

## The three layers

1. **sources/** — the raw material, saved once and never edited afterwards. It is
   the source of truth. Save web pages as plain markdown here.
2. **the pages** — everything you write: one summary per source, plus pages for
   people, ideas, comparisons, and answers. You own these.
3. **this file** — the instructions, which you and the user improve over time.

## Rules you must not break

- Every page (except this file and the `index.md` / `log.md` files) needs a
  `type` in its frontmatter.
- Links between pages are **relative** markdown links, like `../concepts/foo.md`.
  Never use absolute `/...` links and never use `[[wikilinks]]`.
- Never edit a file under `sources/` after it is saved.
- `index.md` and `log.md` are written by the tool. Do not edit them by hand.

## Before you finish any change

Run `engram validate` and make sure it passes.

(The full step-by-step routines for adding a source, answering a question, and
health-checking the wiki will be added here as the tool grows.)
