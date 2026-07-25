import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { type WikiConfig } from '../core/okf_schemas.js';

export type WikiFile = {
	path: string;
	content: string;
};

export type WikiTemplateParams = {
	date: string;
	engramProutVersion: string;
};

const PAGE_FOLDERS = [
	'wiki/summaries',
	'wiki/entities',
	'wiki/concepts',
	'wiki/syntheses',
	'wiki/answers',
	'wiki/questions',
];

const WIKI_INDEX = `# Wiki

This is the main catalog. \`engram_prout\` keeps it up to date — do not edit it by hand.
`;

const GITIGNORE = `.engram_prout/cache/
`;

const CLAUDE_MD_URL = new URL('../../dotclaude_folder/CLAUDE.md', import.meta.url);

function defaultConfig(engramProutVersion: string): WikiConfig {
	return {
		engram_prout_version: engramProutVersion,
		types: [
			{ name: 'Source', dir: 'sources', conventionalSections: [], resourceRequired: true },
			{ name: 'Source Summary', dir: 'wiki/summaries', conventionalSections: ['# Summary', '# Key Points', '# Citations'], resourceRequired: false },
			{ name: 'Person', dir: 'wiki/entities', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Organization', dir: 'wiki/entities', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Product', dir: 'wiki/entities', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Tool', dir: 'wiki/entities', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Concept', dir: 'wiki/concepts', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Method', dir: 'wiki/concepts', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Pattern', dir: 'wiki/concepts', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Metric', dir: 'wiki/concepts', conventionalSections: ['# See also'], resourceRequired: false },
			{ name: 'Reference', dir: 'wiki/concepts', conventionalSections: ['# Citations'], resourceRequired: true },
			{ name: 'Comparison', dir: 'wiki/syntheses', conventionalSections: ['# Comparison', '# Citations'], resourceRequired: false },
			{ name: 'Overview', dir: 'wiki/syntheses', conventionalSections: ['# Landscape', '# Open Questions'], resourceRequired: false },
			{ name: 'Synthesis', dir: 'wiki/syntheses', conventionalSections: ['# Thesis', '# Evidence', '# Citations'], resourceRequired: false },
			{ name: 'Answer', dir: 'wiki/answers', conventionalSections: ['# Question', '# Answer', '# Citations'], resourceRequired: false },
			{ name: 'Question', dir: 'wiki/questions', conventionalSections: ['# Question', '# Why it matters', '# Leads'], resourceRequired: false },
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

function folderIndex(name: string): string {
	return `# ${name}

Nothing here yet. \`engram_prout\` fills this in.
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
			'wiki',
			...PAGE_FOLDERS,
			'.engram_prout',
		];
	}

	static files(params: WikiTemplateParams): WikiFile[] {
		const files: WikiFile[] = [
			{ path: 'wiki/index.md', content: WIKI_INDEX },
			{ path: 'wiki/log.md', content: initialLog(params.date) },
			{ path: '.gitignore', content: GITIGNORE },
			{ path: 'CLAUDE.md', content: WikiTemplate.claudeMd() },
			{ path: '.engram_prout/config.json', content: `${JSON.stringify(defaultConfig(params.engramProutVersion), null, '\t')}\n` },
			{ path: 'sources/index.md', content: folderIndex('sources') },
		];
		for (const folder of PAGE_FOLDERS) {
			files.push({ path: `${folder}/index.md`, content: folderIndex(posix.basename(folder)) });
		}
		return files;
	}

	/**
	 * The agent instructions shipped with every new wiki, kept as a real markdown
	 * file in dotclaude_folder/ at the package root so it can be read and edited
	 * like any other markdown. It ships as-is; nothing compiles it.
	 */
	private static claudeMd(): string {
		return readFileSync(CLAUDE_MD_URL, 'utf8');
	}
}
