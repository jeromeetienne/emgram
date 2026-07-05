# engram

engram is a personal wiki that a language model writes and keeps up to date for
you. You add sources; the model reads them and maintains a set of linked
markdown pages. The files use the Open Knowledge Format (OKF), so a wiki is just
plain markdown in a folder — nothing proprietary, readable with any text editor
and browsable in Obsidian.

This package is the `engram` command line tool. It does the mechanical work:
creating a wiki, checking it, building the index, searching, and so on. **It
never calls a language model itself** — the thinking (reading sources, writing
pages, answering questions) is done by a Claude Code agent that follows the
`CLAUDE.md` file inside each wiki.

Status: early. The full spec and build plan is
[issue #2](https://github.com/jeromeetienne/engram/issues/2).

## The three layers

- **sources** — the raw material you add. Never edited after it is saved.
- **pages** — the markdown the model writes: one summary per source, plus pages
  for people, ideas, comparisons, and answers, all linked together.
- **CLAUDE.md** — the instructions that turn the agent into a careful wiki
  keeper rather than a general chatbot.

## Usage

```
engram init my-wiki       # create a new, empty wiki (a folder)
engram validate my-wiki   # check the folder is a well-formed wiki
```

More commands (`index`, `log`, `search`, `links`, `lint`, ...) are on the way —
see the build plan.
