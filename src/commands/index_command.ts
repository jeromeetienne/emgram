import FsPromises from 'node:fs/promises';
import Path from 'node:path';
import { Bundle } from '../core/bundle.js';
import { IndexBuilder } from '../core/index_builder.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	IndexCommand — regenerates the index.md catalog files from page frontmatter
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout index` command. */
export type IndexCommandOptions = {
	check: boolean;
};

/** IndexCommand regenerates the index.md catalog files from page frontmatter. */
export class IndexCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(target: string, options: IndexCommandOptions): Promise<number> {
		const root = Path.resolve(target);
		const bundle = new Bundle(root);
		await bundle.load();
		const generated = IndexBuilder.buildAll(bundle);
		const stale: string[] = [];

		for (const index of generated) {
			const absPath = Path.join(root, index.path);
			const current = await IndexCommand._readOrEmpty(absPath);
			if (current === index.content) {
				continue;
			}
			stale.push(index.path);
			if (options.check === false) {
				await FsPromises.writeFile(absPath, index.content, 'utf8');
			}
		}

		if (options.check === true) {
			if (stale.length === 0) {
				Reporter.success('index is up to date');
				return 0;
			}
			for (const path of stale) {
				Reporter.warn(`${path}: out of date`);
			}
			Reporter.info(`${stale.length} index file(s) would change — run engram_prout index`);
			return 1;
		}

		if (stale.length === 0) {
			Reporter.success('index already up to date');
		} else {
			Reporter.success(`updated ${stale.length} index file(s)`);
		}
		return 0;
	}

	private static async _readOrEmpty(absPath: string): Promise<string> {
		try {
			return await FsPromises.readFile(absPath, 'utf8');
		} catch {
			return '';
		}
	}
}
