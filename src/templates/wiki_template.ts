import { OKF_VERSION, type WikiConfig } from '../core/okf_schemas.js';

export type WikiFile = {
	path: string;
	content: string;
};

export type WikiTemplateParams = {
	date: string;
	engramVersion: string;
};

const PAGE_FOLDERS = [
	'summaries',
	'entities',
	'concepts',
	'syntheses',
	'answers',
	'questions',
];

const ROOT_INDEX = `---
okf_version: "${OKF_VERSION}"
---

# Wiki

This is the root catalog. \`engram\` keeps it up to date — do not edit it by hand.
`;

const GITIGNORE = `.engram/cache/
`;

const CLAUDE_MD = `# engram wiki — instructions for the agent

You are the keeper of this wiki. You read the sources the user adds and keep a
clear, linked set of markdown pages. The \`engram\` command does the mechanical
work (checking, indexing, searching, linking); it never thinks, so trust its
output and never guess a fact it can give you.

## The three layers

1. **sources/** — the raw material, saved once and never changed. The source of
   truth. Save each source as plain markdown, one file named \`YYYY-MM-DD_slug.md\`.
2. **the pages** — everything you write: one summary per source, plus pages for
   people, ideas, comparisons, and answers. You own these.
3. **this file** — the instructions, improved over time.

## Rules you must never break

- Every page (except this file and the \`index.md\` / \`log.md\` files) needs a
  \`type\` in its frontmatter.
- Links between pages are **relative** markdown links, like \`../concepts/foo.md\`.
  Never use absolute \`/...\` links and never use \`[[wikilinks]]\`.
- Never change a file under \`sources/\` after it is saved.
- \`index.md\` and \`log.md\` are written by the tool (\`engram index\`, \`engram log\`).
  Do not edit them by hand.
- Never delete a page. To retire one, set \`status: deprecated\` and
  \`superseded_by\`, and log it.

## Page types

The folder sets a page's default type (see \`.engram/config.json\`):

- \`sources/\` → Source
- \`summaries/\` → Source Summary (exactly one per source)
- \`entities/\` → Person, Organization, Product, Tool
- \`concepts/\` → Concept, Method, Pattern, Metric, Reference
- \`syntheses/\` → Comparison, Overview, Synthesis
- \`answers/\` → Answer (a filed-back question you answered)
- \`questions/\` → Question (something to look into)

Other types are allowed; the tool tolerates them.

## Frontmatter

- Always: \`type\`.
- On pages you write (not sources): \`title\`, \`description\` (one sentence),
  \`timestamp\` (when created), \`updated\` (when last changed).
- \`resource\`: the canonical URL, on Source / Source Summary / Reference.
- \`sources\`: the list of source page ids a page draws on (e.g.
  \`sources/2026-05-01_some_article\`). Put the same links in a \`# Citations\`
  section too, so a plain reader sees them.
- \`tags\`, \`aliases\`, \`status\`, \`superseded_by\` as needed.

Use \`engram new\` to create a page with the right frontmatter and headings.

## Adding a source (ingest)

1. Save the source as markdown under \`sources/\` named \`YYYY-MM-DD_slug.md\`, with
   \`type: Source\`, \`resource: <url>\`, and a \`timestamp\`. Never edit it again.
2. Read it fully and talk through the takeaways with the user.
3. Find what it touches: \`engram whois <name>\` for each person or org,
   \`engram search <terms>\` and \`engram links <id> --in\` for related pages.
4. Write the summary: \`engram new "Source Summary" summaries/<slug> --resource <url> --source sources/<...>\`.
   Fill in \`# Summary\`, \`# Key Points\`, \`# Citations\`.
5. For each person, idea, or thing the source is about: \`engram new\` it if it is
   missing, otherwise edit the existing page. Weave in the new facts with
   citations, add the source to its \`sources\`, and add reciprocal \`# See also\`
   links (never on a \`sources/\` page).
6. Add or update a Comparison / Overview / Synthesis in \`syntheses/\` if the
   source changes the bigger picture.
7. \`engram fmt\` the pages you touched.
8. \`engram index\` and \`engram validate\` — both must pass.
9. \`engram lint\` — fix anything it flags that this source introduced.
10. \`engram log Ingest "<source title>" --refs <ids you touched>\`.
11. Tell the user what changed.

**Done when:** the source has exactly one summary; every page you touched has
citations and reciprocal links; \`engram validate\` passes; \`engram index --check\`
is clean; \`engram lint\` shows nothing new; a log entry is written.

## Answering a question (query)

1. Read \`index.md\` first, then \`engram search <question>\` and \`engram ls --tag <t>\`
   to find pages.
2. Read the top pages and follow \`engram links\` and \`# See also\`.
3. Answer with citations that link to the pages and their sources.
4. If the answer is worth keeping: \`engram new Answer answers/<slug> --source <ids>\`,
   write \`# Question\`, \`# Answer\`, \`# Citations\`, and link back from the pages you
   cited.
5. If you filed it: \`engram fmt\`, \`engram index\`, \`engram validate\`, then
   \`engram log Query "<question>" --refs <ids>\`.
6. If you found a gap or a contradiction, add a Question page in \`questions/\`.

**Done when:** the answer cites its sources; if filed, it links back from every
page it cites and \`engram validate\` passes.

## Health check (lint)

1. \`engram lint\` for the mechanical signals (broken links, orphans, stale pages,
   duplicates, sources without a summary, and so on).
2. Read the flagged pages and apply judgment the tool cannot: contradictions
   between pages, claims a newer source overturns, ideas that are only ever
   linked but have no page, missing cross-links, gaps worth a web search.
3. Propose a batch of fixes to the user, then apply the approved ones: merge
   duplicates with \`engram move\`, write missing pages with \`engram new\`, add
   links, mark superseded claims (\`status\` + \`superseded_by\`), turn open questions
   into \`questions/\` pages. Never delete.
4. Re-run \`engram fmt\`, \`engram index\`, \`engram validate\`, \`engram lint\`.
5. \`engram log Lint "<what you fixed>"\`.

## When to stop and ask

- Two entities that might be the same person or thing.
- Sources that contradict each other.
- Anything that would delete a page or change a \`sources/\` file.

## Improving this file

As conventions settle you may propose changes to this file. Apply them only with
the user's ok, and log an \`Update\`.

## Command reference

- \`engram validate [path]\` — check the wiki is well formed
- \`engram new <type> <id>\` — create a page from its type template
- \`engram fmt [path]\` — tidy frontmatter and links
- \`engram index [path]\` — rebuild the \`index.md\` catalogs
- \`engram log <verb> <message> [--refs ...]\` — add a dated log entry
- \`engram search <query> [path]\` — find pages
- \`engram ls [path] [--type --tag]\` — list pages
- \`engram links <id> [path] [--in --out --broken]\` — a page's links
- \`engram show <id> [path]\` — a page's details
- \`engram whois <name> [path]\` — resolve a name or alias
- \`engram move <old> <new> [path]\` — rename a page and fix its links
- \`engram lint [path]\` — health check
- \`engram status [path]\` — dashboard
- \`engram reindex [path]\` — rebuild the search cache
`;

function defaultConfig(engramVersion: string): WikiConfig {
	return {
		engram_version: engramVersion,
		types: [
			{ name: 'Source', dir: 'sources', conventionalSections: [], resourceRequired: true },
			{ name: 'Source Summary', dir: 'summaries', conventionalSections: ['# Summary', '# Key Points', '# Citations'], resourceRequired: false },
			{ name: 'Person', dir: 'entities', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Organization', dir: 'entities', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Product', dir: 'entities', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Tool', dir: 'entities', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Concept', dir: 'concepts', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Method', dir: 'concepts', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Pattern', dir: 'concepts', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Metric', dir: 'concepts', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Reference', dir: 'concepts', conventionalSections: ['# Citations'], resourceRequired: true },
			{ name: 'Comparison', dir: 'syntheses', conventionalSections: ['# Comparison', '# Citations'], resourceRequired: false },
			{ name: 'Overview', dir: 'syntheses', conventionalSections: ['# Landscape', '# Open Questions'], resourceRequired: false },
			{ name: 'Synthesis', dir: 'syntheses', conventionalSections: ['# Thesis', '# Evidence', '# Citations'], resourceRequired: false },
			{ name: 'Answer', dir: 'answers', conventionalSections: ['# Question', '# Answer', '# Citations'], resourceRequired: false },
			{ name: 'Question', dir: 'questions', conventionalSections: ['# Question', '# Why it matters', '# Leads'], resourceRequired: false },
		],
		layers: {
			raw: ['sources'],
			pages: PAGE_FOLDERS,
			schema: [],
		},
		searchWeights: { title: 3, description: 2, tags: 2, body: 1 },
		linkPolicy: { form: 'relative', allowWikilinks: false },
	};
}

function folderIndex(folder: string): string {
	return `# ${folder}

Nothing here yet. \`engram\` fills this in.
`;
}

function initialLog(date: string): string {
	return `# Log

## ${date}

- **Init**: created the wiki.
`;
}

export class WikiTemplate {
	static dirs(): string[] {
		return [
			'sources',
			'sources/raw',
			...PAGE_FOLDERS,
			'.engram',
		];
	}

	static files(params: WikiTemplateParams): WikiFile[] {
		const files: WikiFile[] = [
			{ path: 'index.md', content: ROOT_INDEX },
			{ path: 'log.md', content: initialLog(params.date) },
			{ path: '.gitignore', content: GITIGNORE },
			{ path: 'CLAUDE.md', content: CLAUDE_MD },
			{ path: '.engram/config.json', content: `${JSON.stringify(defaultConfig(params.engramVersion), null, '\t')}\n` },
			{ path: 'sources/index.md', content: folderIndex('sources') },
		];
		for (const folder of PAGE_FOLDERS) {
			files.push({ path: `${folder}/index.md`, content: folderIndex(folder) });
		}
		return files;
	}
}
