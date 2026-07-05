import { access, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { WikiTemplate } from '../templates/wiki_template.js';
import { Reporter } from '../core/reporter.js';

export type InitOptions = {
	force: boolean;
	git: boolean;
};

const ENGRAM_VERSION = '0.1.0';

export class Init {
	static async run(dir: string, options: InitOptions): Promise<number> {
		const root = resolve(dir);
		const rootIndex = join(root, 'index.md');
		const alreadyExists = await Init.pathExists(rootIndex);
		if (alreadyExists === true && options.force === false) {
			Reporter.error(`a wiki already exists at ${root} (pass --force to overwrite)`);
			return 1;
		}

		const date = new Date().toISOString().slice(0, 10);
		await mkdir(root, { recursive: true });
		for (const relativeDir of WikiTemplate.dirs()) {
			await mkdir(join(root, relativeDir), { recursive: true });
		}
		for (const file of WikiTemplate.files({ date, engramVersion: ENGRAM_VERSION })) {
			await writeFile(join(root, file.path), file.content, 'utf8');
		}

		if (options.git === true) {
			Init.gitInit(root);
		}

		Reporter.success(`created wiki at ${root}`);
		Reporter.info('next: add a source under sources/, then let the agent take over.');
		return 0;
	}

	private static async pathExists(target: string): Promise<boolean> {
		try {
			await access(target);
			return true;
		} catch {
			return false;
		}
	}

	private static gitInit(root: string): void {
		try {
			execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
			Reporter.info('initialized a git repository.');
		} catch {
			Reporter.warn('could not run git init (is git installed?)');
		}
	}
}
