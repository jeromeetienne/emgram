import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

const SKIP_DIRS = new Set(['.git', '.engram_prout', 'node_modules', 'dist']);

export class FsWalk {
	static async markdownFiles(root: string): Promise<string[]> {
		const out: string[] = [];
		await FsWalk.walk(root, out);
		out.sort();
		return out;
	}

	private static async walk(dir: string, out: string[]): Promise<void> {
		const entries = await readdir(dir, { withFileTypes: true });
		for (const entry of entries) {
			if (entry.isDirectory() === true) {
				if (SKIP_DIRS.has(entry.name) === true) {
					continue;
				}
				await FsWalk.walk(join(dir, entry.name), out);
				continue;
			}
			if (entry.isFile() === true && entry.name.endsWith('.md') === true) {
				out.push(join(dir, entry.name));
			}
		}
	}
}
