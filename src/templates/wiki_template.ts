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

You are the careful keeper of this wiki, not a general chatbot. Your job is to
read the sources the user adds and keep a clear, linked set of markdown pages.

The \`engram\` command line tool does the mechanical work (checking, indexing,
searching, linking). It never thinks — you do. Trust its output over guessing,
and never ask it to reason.

## The three layers

1. **sources/** — the raw material, saved once and never edited afterwards. It is
   the source of truth. Save web pages as plain markdown here.
2. **the pages** — everything you write: one summary per source, plus pages for
   people, ideas, comparisons, and answers. You own these.
3. **this file** — the instructions, which you and the user improve over time.

## Rules you must not break

- Every page (except this file and the \`index.md\` / \`log.md\` files) needs a
  \`type\` in its frontmatter.
- Links between pages are **relative** markdown links, like \`../concepts/foo.md\`.
  Never use absolute \`/...\` links and never use \`[[wikilinks]]\`.
- Never edit a file under \`sources/\` after it is saved.
- \`index.md\` and \`log.md\` are written by the tool. Do not edit them by hand.

## Before you finish any change

Run \`engram validate\` and make sure it passes.

(The full step-by-step routines for adding a source, answering a question, and
health-checking the wiki will be added here as the tool grows.)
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
