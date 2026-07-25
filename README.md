# engram_prout

engram_prout is a personal wiki that a language model writes and keeps up to date for you. You add sources; the model reads them and maintains a set of linked markdown pages. The files use the [Open Knowledge Format][okf] (OKF), so a wiki is just plain markdown in a folder — nothing proprietary, readable in any text editor and browsable in [Obsidian].

This package provides the `engram_prout` command line tool, run with `npx`. It does the mechanical work: creating a wiki, checking it, building the index, searching, linking, and tidying. **It never calls a language model itself.** The thinking — reading sources, writing pages, answering questions — is done by a [Claude Code] agent that follows the `CLAUDE.md` file inside each wiki. The tool is the hands; the agent is the head.

## How it fits together

```
you ── add a source ──▶  Claude Code agent  ──uses──▶  engram_prout (this tool)
                         reads CLAUDE.md              validate · index · search
                         writes the pages             links · lint · move · log
```

- **You** drop a source into the wiki and say "ingest this".
- **The agent** reads it, writes a summary and the pages it touches, and links everything together — following the routines in `CLAUDE.md`.
- **engram_prout** keeps it all honest: it checks the format, rebuilds the catalog, finds broken links and orphans, and searches — deterministically, the same way every time.

## The three layers

- **sources/** — the raw material you add, saved once and never edited again.
- **wiki/** — the markdown the model writes: one summary per source, plus pages for people, ideas, comparisons, and answers, all linked together. The tool keeps `wiki/index.md` and `wiki/log.md` current.
- **CLAUDE.md** — the instructions that turn the agent into a careful wiki keeper: the rules, the per-type frontmatter, and step-by-step routines for adding a source, answering a question, and health-checking the wiki.

## Requirements

- **Node.js 18 or later.** There is nothing to install for engram_prout itself: every command below is run with `npx`, which fetches the tool on demand.
- **[Claude Code].** The wiki is written by the agent, not by this tool. Without it you have a folder of markdown and a set of checking commands, but nothing that reads your sources or writes your pages.

## Quick start

**1. Create the wiki.** It is just a folder.

```sh
npx engram_prout init my-wiki
```

**2. Move into it.**

```sh
cd my-wiki
```

**3. Start the agent** in that folder. It reads the `CLAUDE.md` that `init` put there, which is what teaches it to keep the wiki.

```sh
claude
```

**4. Add a source.** Save whatever you want the wiki to know about — an article, a transcript, a set of notes — as a markdown file under `sources/`, named `YYYY-MM-DD_slug.md`.

**5. Ask the agent to ingest it**, in the Claude Code prompt:

```
ingest sources/2026-07-05_karpathy_llm_wiki.md
```

The agent reads the source, writes a summary and the pages it touches, links them together, and leaves the wiki valid, indexed, and logged. From then on you can also ask it questions, and it will answer from the wiki and write the answer back into it.

To see where things stand at any time, without the agent:

```sh
npx engram_prout status
```

```sh
npx engram_prout validate
```

```sh
npx engram_prout lint
```

Those three report, in order: a dashboard of pages, sources, links and the last log entry; whether the folder is a well-formed wiki; and any broken links, orphans or stale pages.

A wiki is an ordinary folder, so you can put it under version control yourself with `git init` if you want to. The tool never touches git: it writes a `.gitignore` for its own cache and nothing else.

## Commands

**Set up and check**

| command | what it does |
| --- | --- |
| `npx engram_prout init [dir]` | create a new wiki (a folder) |
| `npx engram_prout validate [path]` | check the folder is a well-formed OKF wiki |
| `npx engram_prout lint [path]` | report broken links, orphans, stale pages, duplicates |
| `npx engram_prout status [path]` | a dashboard of the wiki |

**Write and maintain**

| command | what it does |
| --- | --- |
| `npx engram_prout new <type> <id>` | create a page from its type template |
| `npx engram_prout fmt [path]` | tidy frontmatter and rewrite links to relative form |
| `npx engram_prout move <old> <new>` | rename a page and fix every link and reference to it |
| `npx engram_prout index [path]` | rebuild the `index.md` catalog files |
| `npx engram_prout log <verb> <message>` | append a dated entry to `log.md` |

**Find and navigate**

| command | what it does |
| --- | --- |
| `npx engram_prout search <query> [path]` | search the pages (BM25 over title, description, tags, body) |
| `npx engram_prout ls [path]` | list pages, filter by `--type` or `--tag` |
| `npx engram_prout links <id> [path]` | a page's inbound, outbound, and broken links |
| `npx engram_prout show <id> [path]` | a page's frontmatter and links |
| `npx engram_prout whois <name> [path]` | resolve a name or alias to matching pages |
| `npx engram_prout reindex [path]` | rebuild the search cache under `.engram_prout/` |

Most read commands take `--json` for scripting. Run `npx engram_prout <command> --help` for the full options.

## About the format

A wiki is an OKF bundle: a folder of markdown files, each with a small YAML frontmatter block whose only required field is `type`. `index.md` and `log.md` are reserved and written by the tool. Links between pages are **relative** markdown links (like `../concepts/foo.md`) — never absolute paths and never `[[wikilinks]]` — so the folder stays portable and readable anywhere.

The idea of a wiki that a language model keeps up to date comes from Andrej Karpathy's [LLM wiki][karpathy]. The full spec and build plan is [issue #2](https://github.com/jeromeetienne/engram_prout/issues/2).

## License

MIT © Jerome Etienne

[okf]: https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md
[karpathy]: https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f
[Obsidian]: https://obsidian.md
[Claude Code]: https://claude.ai/code
