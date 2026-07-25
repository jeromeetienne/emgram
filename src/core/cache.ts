import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { FsWalk } from './fs_walk.js';

export type ModelPage = {
	id: string;
	relPath: string;
	kind: string;
	type: string;
	title: string;
	description: string;
	tags: string[];
	aliases: string[];
	tokens: string[];
	edges: Array<{ target: string; toId: string }>;
};

export type IndexModel = {
	version: number;
	signature: string;
	pages: ModelPage[];
};

const CACHE_DIR = '.engram_prout/cache';
const CACHE_FILE = 'index.json';

export class Cache {
	static async signature(root: string): Promise<string> {
		const files = await FsWalk.markdownFiles(root);
		const parts: string[] = [];
		for (const absPath of files) {
			const info = await stat(absPath);
			parts.push(`${relative(root, absPath)}:${info.size}:${Math.round(info.mtimeMs)}`);
		}
		const configPath = join(root, '.engram_prout', 'config.json');
		try {
			const info = await stat(configPath);
			parts.push(`config:${info.size}:${Math.round(info.mtimeMs)}`);
		} catch {
			parts.push('config:absent');
		}
		return createHash('sha1').update(parts.join('\n')).digest('hex');
	}

	static async load(root: string): Promise<IndexModel | null> {
		const path = join(root, CACHE_DIR, CACHE_FILE);
		try {
			const text = await readFile(path, 'utf8');
			return JSON.parse(text) as IndexModel;
		} catch {
			return null;
		}
	}

	static async save(root: string, model: IndexModel): Promise<void> {
		const dir = join(root, CACHE_DIR);
		await mkdir(dir, { recursive: true });
		await writeFile(join(dir, CACHE_FILE), JSON.stringify(model), 'utf8');
	}
}
