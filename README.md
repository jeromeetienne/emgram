# engram_prout

engram_prout builds and maintains a **language model wiki** stored in the **[Open Knowledge Format][okf]**. Two ideas, one folder:

- **A language model wiki**, the kind Andrej Karpathy describes in [his note on the subject][karpathy]: instead of a chat history you cannot search, the model keeps a real wiki for you. You hand it sources; it reads them and writes linked markdown pages about the people, ideas and things they contain, revising the existing pages as new sources arrive. The wiki, not the conversation, is where the knowledge lives.
- **The Open Knowledge Format** (OKF), the [open specification][okf] that says what those files look like: a folder of plain markdown files, each with a small YAML frontmatter block. Nothing proprietary, no database, no server — readable in any text editor, viewable on GitHub, browsable with backlinks and a graph view in [Obsidian], and easy to keep in git.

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

- **sources/** — the raw material you supply, saved once and never edited again.
- **wiki/** — the pages the agent writes, all linked to each other and back to the sources they came from.
- **CLAUDE.md** — the instructions that turn the agent into a careful wiki keeper: the rules, the frontmatter each page type needs, and step-by-step routines for adding a source, answering a question, and health-checking the wiki.

## Requirements

- **Node.js 18 or later.** There is nothing to install for engram_prout itself: every command below is run with `npx`, which fetches the tool on demand.
- **[Claude Code].** The wiki is written by the agent, not by this tool. Without it you have a folder of markdown and a set of checking commands, but nothing that reads your sources or writes your pages.

## Getting started

From nothing to a wiki that answers questions, in about five minutes.

### 1. Create the wiki

```sh
npx engram_prout init my-wiki
```

That folder is the whole thing — no database, no server, nothing hidden:

```
my-wiki/
	CLAUDE.md              the agent's instructions
	sources/               the articles and notes you hand over, as saved
	wiki/                  every page the agent writes
		index.md           the catalog, kept current by the tool
		log.md             what changed and when
		summaries/         one summary per source
		entities/          people, organizations, products, tools
		concepts/          ideas, methods, patterns, metrics
		syntheses/         comparisons and overviews across sources
		answers/           questions you asked, answered and filed
		questions/         open questions worth looking into
	.engram_prout/         the tool's own configuration and search cache
```

Every folder starts empty apart from an `index.md`. Nothing here is written yet.

### 2. Start the agent

```sh
cd my-wiki
```

```sh
claude
```

Start it from inside the wiki folder. That is where `CLAUDE.md` is, and reading that file is what turns a general assistant into the keeper of this particular wiki.

### 3. Feed it your first source

Type this at the Claude Code prompt, with the address of an article you actually care about:

```
ingest https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f
```

You do not create any file yourself. The agent fetches the article, saves it under `sources/` with a proper name and frontmatter, and then writes the wiki around it: a summary page, a page for each person, idea, or thing the article is about, links in both directions between them, an updated catalog, and a dated line in the log. It tells you what it changed when it is done.

A local file works the same way — `ingest ./notes/meeting.md` — and so does pasting the text and saying "ingest this".

Your folder now has something in it:

```
my-wiki/
	sources/
		2026-07-05_karpathy_llm_wiki.md
	wiki/
		summaries/karpathy_llm_wiki.md
		entities/andrej_karpathy.md
		concepts/llm_wiki.md
```

### 4. Read what it wrote

Open `wiki/index.md` and follow the links. It is ordinary markdown with ordinary relative links, so it reads fine in any text editor, on GitHub, or in [Obsidian] if you want the graph view and backlinks.

### 5. Ask it things

Once there is something in the wiki, ask in plain language:

```
what does the wiki say about context windows?
```

The agent searches the wiki, reads the pages that matter, and answers with citations linking back to them. Ask it to file the answer and it becomes a page of its own under `wiki/answers/`, linked from everything it cites — so the next person to ask finds the answer instead of rebuilding it.

If it finds a gap or a contradiction, it writes a Question page rather than guessing.

### 6. Keep it healthy

After a few sources, ask for a sweep:

```
run a health check on the wiki
```

The agent looks for broken links, pages nothing links to, sources with no summary, duplicate pages, and claims a newer source has overturned. It proposes a batch of fixes and applies the ones you approve. It never deletes a page — retired pages get marked, not removed.

You can also check the wiki yourself, without the agent:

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

A wiki is an OKF bundle. The only required frontmatter field is `type`; `index.md` and `log.md` are reserved names, written by the tool. Links between pages are **relative** markdown links (like `../concepts/foo.md`) — never absolute paths and never `[[wikilinks]]` — so the folder stays portable and readable anywhere.

- The format is specified in the [OKF specification][okf].
- The idea it serves is described in [Andrej Karpathy's note on language model wikis][karpathy].
- How this particular tool implements both is [issue #2](https://github.com/jeromeetienne/engram_prout/issues/2).

## License

MIT © Jerome Etienne

[okf]: https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md
[karpathy]: https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f
[Obsidian]: https://obsidian.md
[Claude Code]: https://claude.ai/code
