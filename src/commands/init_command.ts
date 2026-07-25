import FsPromises from 'node:fs/promises';
import Path from 'node:path';
import { WikiTemplate } from '../templates/wiki_template.js';
import { Bundle } from '../core/bundle.js';
import { IndexBuilder } from '../core/index_builder.js';
import { PkgVersion } from '../core/pkg_version.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	InitCommand — creates a new wiki folder from the template
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout init` command. */
export type InitCommandOptions = {
	force: boolean;
};

/** InitCommand creates a new wiki folder from the template. */
export class InitCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(dir: string, options: InitCommandOptions): Promise<number> {
		const root = Path.resolve(dir);
		const rootIndex = Path.join(root, 'wiki', 'index.md');
		const alreadyExists = await InitCommand._pathExists(rootIndex);
		if (alreadyExists === true && options.force === false) {
			Reporter.error(`a wiki already exists at ${root} (pass --force to overwrite)`);
			return 1;
		}

		const date = new Date().toISOString().slice(0, 10);
		await FsPromises.mkdir(root, { recursive: true });
		const templateFiles = await WikiTemplate.files({ date, engramProutVersion: PkgVersion.current() });
		for (const file of templateFiles) {
			const absPath = Path.join(root, file.path);
			await FsPromises.mkdir(Path.dirname(absPath), { recursive: true });
			await FsPromises.writeFile(absPath, file.content, 'utf8');
		}
		await InitCommand._writeIndexes(root);

		Reporter.success(`created wiki at ${root}`);
		Reporter.info('next: add a source under sources/, then let the agent take over.');
		return 0;
	}

	/**
	 * Rewrites the index.md files the template just copied, using the same code
	 * `engram_prout index` uses, so a brand-new wiki already passes
	 * `engram_prout index --check` and the template holds no second copy of that
	 * generated text.
	 */
	private static async _writeIndexes(root: string): Promise<void> {
		const bundle = new Bundle(root);
		await bundle.load();
		for (const index of IndexBuilder.buildAll(bundle)) {
			await FsPromises.writeFile(Path.join(root, index.path), index.content, 'utf8');
		}
	}

	private static async _pathExists(target: string): Promise<boolean> {
		try {
			await FsPromises.access(target);
			return true;
		} catch {
			return false;
		}
	}
}
