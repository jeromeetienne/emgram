import FsPromises from 'node:fs/promises';
import ChildProcess from 'node:child_process';
import Path from 'node:path';
import { WikiTemplate } from '../templates/wiki_template.js';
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
	git: boolean;
};

const PRE_COMMIT_HOOK = `#!/bin/sh
# engram_prout: keep the wiki consistent before committing
command -v engram_prout >/dev/null 2>&1 || { echo "engram_prout not on PATH; skipping checks"; exit 0; }
engram_prout validate . && engram_prout lint .
`;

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
		for (const relativeDir of WikiTemplate.dirs()) {
			await FsPromises.mkdir(Path.join(root, relativeDir), { recursive: true });
		}
		for (const file of WikiTemplate.files({ date, engramProutVersion: PkgVersion.current() })) {
			await FsPromises.writeFile(Path.join(root, file.path), file.content, 'utf8');
		}

		if (options.git === true) {
			await InitCommand._installGit(root);
		}

		Reporter.success(`created wiki at ${root}`);
		Reporter.info('next: add a source under sources/, then let the agent take over.');
		return 0;
	}

	private static async _pathExists(target: string): Promise<boolean> {
		try {
			await FsPromises.access(target);
			return true;
		} catch {
			return false;
		}
	}

	private static async _installGit(root: string): Promise<void> {
		try {
			ChildProcess.execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
			const hookPath = Path.join(root, '.git', 'hooks', 'pre-commit');
			await FsPromises.writeFile(hookPath, PRE_COMMIT_HOOK, 'utf8');
			await FsPromises.chmod(hookPath, 0o755);
			Reporter.info('initialized a git repository with an engram_prout pre-commit hook.');
		} catch {
			Reporter.warn('could not set up git (is git installed?)');
		}
	}
}
