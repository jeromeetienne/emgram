import { readdir, readFile } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';
import { OkfParser } from './okf_parser.js';
import { ConceptId } from './concept_id.js';
import { RESERVED_FILENAMES, SCHEMA_FILENAME } from './okf_schemas.js';

const SKIP_DIRS = new Set(['.git', '.engram', 'node_modules', 'dist']);
const RESERVED: readonly string[] = RESERVED_FILENAMES;

export type PageKind = 'concept' | 'reserved' | 'schema';

export type LoadedPage = {
	id: string;
	relPath: string;
	absPath: string;
	kind: PageKind;
	data: Record<string, unknown>;
	body: string;
	error: string | null;
};

export class Bundle {
	readonly root: string;
	private pages: LoadedPage[] = [];

	constructor(root: string) {
		this.root = root;
	}

	async load(): Promise<void> {
		const files = await Bundle.walk(this.root);
		const loaded: LoadedPage[] = [];
		for (const absPath of files) {
			const relPath = relative(this.root, absPath).split('\\').join('/');
			let data: Record<string, unknown> = {};
			let body = '';
			let error: string | null = null;
			const text = await readFile(absPath, 'utf8');
			try {
				const parsed = OkfParser.parse(text);
				data = parsed.data;
				body = parsed.body;
			} catch (cause) {
				error = cause instanceof Error ? cause.message : String(cause);
				body = text;
			}
			loaded.push({
				id: ConceptId.fromPath(relPath),
				relPath,
				absPath,
				kind: Bundle.classify(relPath),
				data,
				body,
				error,
			});
		}
		this.pages = loaded;
	}

	all(): readonly LoadedPage[] {
		return this.pages;
	}

	concepts(): LoadedPage[] {
		return this.pages.filter((page) => page.kind === 'concept');
	}

	byId(id: string): LoadedPage | undefined {
		return this.pages.find((page) => page.id === id);
	}

	hasId(id: string): boolean {
		return this.pages.some((page) => page.id === id);
	}

	private static classify(relPath: string): PageKind {
		const base = basename(relPath);
		if (base === SCHEMA_FILENAME) {
			return 'schema';
		}
		if (RESERVED.includes(base) === true) {
			return 'reserved';
		}
		return 'concept';
	}

	private static async walk(dir: string): Promise<string[]> {
		const out: string[] = [];
		const entries = await readdir(dir, { withFileTypes: true });
		for (const entry of entries) {
			if (entry.isDirectory() === true) {
				if (SKIP_DIRS.has(entry.name) === true) {
					continue;
				}
				out.push(...(await Bundle.walk(join(dir, entry.name))));
				continue;
			}
			if (entry.isFile() === true && entry.name.endsWith('.md') === true) {
				out.push(join(dir, entry.name));
			}
		}
		return out;
	}
}
