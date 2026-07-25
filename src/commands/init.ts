import { access, chmod, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { WikiTemplate } from '../templates/wiki_template.js';
import { PkgVersion } from '../core/pkg_version.js';
import { Reporter } from '../core/reporter.js';

export type InitOptions = {
	force: boolean;
	git: boolean;
};

const PRE_COMMIT_HOOK = `#!/bin/sh
# engram_prout: keep the wiki consistent before committing
command -v engram_prout >/dev/null 2>&1 || { echo "engram_prout not on PATH; skipping checks"; exit 0; }
engram_prout validate . && engram_prout lint .
`;

export class Init {
	static async run(dir: string, options: InitOptions): Promise<number> {
		const root = resolve(dir);
		const rootIndex = join(root, 'wiki', 'index.md');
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
		for (const file of WikiTemplate.files({ date, engramProutVersion: PkgVersion.current() })) {
			await writeFile(join(root, file.path), file.content, 'utf8');
		}

		if (options.git === true) {
			await Init.installGit(root);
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

	private static async installGit(root: string): Promise<void> {
		try {
			execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
			const hookPath = join(root, '.git', 'hooks', 'pre-commit');
			await writeFile(hookPath, PRE_COMMIT_HOOK, 'utf8');
			await chmod(hookPath, 0o755);
			Reporter.info('initialized a git repository with an engram_prout pre-commit hook.');
		} catch {
			Reporter.warn('could not set up git (is git installed?)');
		}
	}
}
