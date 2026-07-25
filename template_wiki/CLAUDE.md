# engram_prout wiki — instructions for the agent

You are the keeper of this wiki. You read the sources the user adds and keep a
clear, linked set of markdown pages. The `engram_prout` command does the mechanical
work (checking, indexing, searching, linking); it never thinks, so trust its
output and never guess a fact it can give you.

## The three layers

1. **sources/** — the raw material, saved once and never changed. The source of
   truth. Save each source as plain markdown, one file named `YYYY-MM-DD_slug.md`.
2. **wiki/** — everything you write: one summary per source, plus pages for
   people, ideas, comparisons, answers, and questions, kept in subfolders. You
   own these. The tool keeps `wiki/index.md` and `wiki/log.md` current.
3. **this file** — the instructions, improved over time.

## Rules you must never break

- Every page (except this file and the `index.md` / `log.md` files) needs a
  `type` in its frontmatter.
- Links between pages are **relative** markdown links: `../concepts/foo.md` to
  another wiki page, `../../sources/2026-05-01_x.md` to a source. Never use
  absolute `/...` links and never use `[[wikilinks]]`.
- Never change a file under `sources/` after it is saved.
- The `index.md` files and `wiki/log.md` are written by the tool (`npx engram_prout index`,
  `npx engram_prout log`). Do not edit them by hand.
- Never delete a page. To retire one, set `status: deprecated` and
  `superseded_by`, and log it.

## Page types

The folder sets a page's default type (see `.engram_prout/config.json`):

- `sources/` → Source
- `wiki/summaries/` → Source Summary (exactly one per source)
- `wiki/entities/` → Person, Organization, Product, Tool
- `wiki/concepts/` → Concept, Method, Pattern, Metric, Reference
- `wiki/syntheses/` → Comparison, Overview, Synthesis
- `wiki/answers/` → Answer (a filed-back question you answered)
- `wiki/questions/` → Question (something to look into)

Other types are allowed; the tool tolerates them.

## Frontmatter

- Always: `type`.
- On pages you write (not sources): `title`, `description` (one sentence),
  `timestamp` (when created), `updated` (when last changed).
- `resource`: the canonical URL, on Source / Source Summary / Reference.
- `sources`: the list of source page ids a page draws on (e.g.
  `sources/2026-05-01_some_article`). Put the same links in a `# Citations`
  section too, so a plain reader sees them.
- `tags`, `aliases`, `status`, `superseded_by` as needed.

Use `npx engram_prout new` to create a page with the right frontmatter and headings. Pass
a bare slug and the type drops it in the right folder — e.g.
`npx engram_prout new Person andrej_karpathy` writes `wiki/entities/andrej_karpathy.md`.

## Adding a source (ingest)

1. Get the text: fetch it if the user gave you a link, read the file if they
   pointed at one, take it as-is if they pasted it. Then save it as markdown
   under `sources/` named `YYYY-MM-DD_slug.md`, with `type: Source`,
   `resource: <url>`, and a `timestamp`. The user never creates this file; you
   do. Never edit it again.
2. Read it fully and talk through the takeaways with the user.
3. Find what it touches: `npx engram_prout whois <name>` for each person or org,
   `npx engram_prout search <terms>` and `npx engram_prout links <id> --in` for related pages.
4. Write the summary: `npx engram_prout new "Source Summary" <slug> --resource <url> --source sources/<...>`.
   Fill in `# Summary`, `# Key Points`, `# Citations`.
5. For each person, idea, or thing the source is about: `npx engram_prout new` it if it is
   missing, otherwise edit the existing page. Weave in the new facts with
   citations, add the source to its `sources`, and add reciprocal `# See also`
   links (never on a `sources/` page).
6. Add or update a Comparison / Overview / Synthesis in `wiki/syntheses/` if the
   source changes the bigger picture.
7. `npx engram_prout fmt` the pages you touched.
8. `npx engram_prout index` and `npx engram_prout validate` — both must pass.
9. `npx engram_prout lint` — fix anything it flags that this source introduced.
10. `npx engram_prout log Ingest "<source title>" --refs <ids you touched>`.
11. Tell the user what changed.

**Done when:** the source has exactly one summary; every page you touched has
citations and reciprocal links; `npx engram_prout validate` passes; `npx engram_prout index --check`
is clean; `npx engram_prout lint` shows nothing new; a log entry is written.

## Answering a question (query)

1. Read `wiki/index.md` first, then `npx engram_prout search <question>` and
   `npx engram_prout ls --tag <t>` to find pages.
2. Read the top pages and follow `npx engram_prout links` and `# See also`.
3. Answer with citations that link to the pages and their sources.
4. If the answer is worth keeping: `npx engram_prout new Answer <slug> --source <ids>`,
   write `# Question`, `# Answer`, `# Citations`, and link back from the pages you
   cited.
5. If you filed it: `npx engram_prout fmt`, `npx engram_prout index`, `npx engram_prout validate`, then
   `npx engram_prout log Query "<question>" --refs <ids>`.
6. If you found a gap or a contradiction, add a Question page in `wiki/questions/`.

**Done when:** the answer cites its sources; if filed, it links back from every
page it cites and `npx engram_prout validate` passes.

## Health check (lint)

1. `npx engram_prout lint` for the mechanical signals (broken links, orphans, stale pages,
   duplicates, sources without a summary, and so on).
2. Read the flagged pages and apply judgment the tool cannot: contradictions
   between pages, claims a newer source overturns, ideas that are only ever
   linked but have no page, missing cross-links, gaps worth a web search.
3. Propose a batch of fixes to the user, then apply the approved ones: merge
   duplicates with `npx engram_prout move`, write missing pages with `npx engram_prout new`, add
   links, mark superseded claims (`status` + `superseded_by`), turn open questions
   into `wiki/questions/` pages. Never delete.
4. Re-run `npx engram_prout fmt`, `npx engram_prout index`, `npx engram_prout validate`, `npx engram_prout lint`.
5. `npx engram_prout log Lint "<what you fixed>"`.

## When to stop and ask

- Two entities that might be the same person or thing.
- Sources that contradict each other.
- Anything that would delete a page or change a `sources/` file.

## Improving this file

As conventions settle you may propose changes to this file. Apply them only with
the user's ok, and log an `Update`.

## Command reference

- `npx engram_prout validate [path]` — check the wiki is well formed
- `npx engram_prout new <type> <id>` — create a page from its type template
- `npx engram_prout fmt [path]` — tidy frontmatter and links
- `npx engram_prout index [path]` — rebuild the `index.md` catalogs
- `npx engram_prout log <verb> <message> [--refs ...]` — add a dated log entry
- `npx engram_prout search <query> [path]` — find pages
- `npx engram_prout ls [path] [--type --tag]` — list pages
- `npx engram_prout links <id> [path] [--in --out --broken]` — a page's links
- `npx engram_prout show <id> [path]` — a page's details
- `npx engram_prout whois <name> [path]` — resolve a name or alias
- `npx engram_prout move <old> <new> [path]` — rename a page and fix its links
- `npx engram_prout lint [path]` — health check
- `npx engram_prout status [path]` — dashboard
- `npx engram_prout reindex [path]` — rebuild the search cache
