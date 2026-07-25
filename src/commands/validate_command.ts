import Path from 'node:path';
import { Bundle } from '../core/bundle.js';
import { WikiConfig } from '../core/wiki_config.js';
import { WikiLink } from '../core/wiki_link.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	ValidateCommand — checks that a folder is a well-formed OKF wiki
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout validate` command. */
export type ValidateCommandOptions = {
	json: boolean;
	strict: boolean;
};

type ValidateIssue = {
	level: 'error' | 'warning';
	file: string;
	message: string;
};

const AUTHORED_RECOMMENDED = ['title', 'description', 'timestamp', 'updated'];

/** ValidateCommand checks that a folder is a well-formed OKF wiki. */
export class ValidateCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(target: string, options: ValidateCommandOptions): Promise<number> {
		const root = Path.resolve(target);
		const bundle = new Bundle(root);
		await bundle.load();
		const issues: ValidateIssue[] = [];

		try {
			await WikiConfig.load(root);
		} catch (cause) {
			issues.push({
				level: 'warning',
				file: '.engram_prout/config.json',
				message: `config is present but invalid: ${cause instanceof Error ? cause.message : String(cause)}`,
			});
		}

		let checked = 0;
		for (const page of bundle.concepts()) {
			checked += 1;
			if (page.error !== null) {
				issues.push({ level: 'error', file: page.relPath, message: `invalid YAML frontmatter: ${page.error}` });
				continue;
			}
			const type = page.data['type'];
			if (typeof type !== 'string' || type.trim().length === 0) {
				issues.push({ level: 'error', file: page.relPath, message: 'missing or empty required field: type' });
				continue;
			}

			if (type === 'Source') {
				if (ValidateCommand._isMissing(page.data, 'resource') === true) {
					issues.push({ level: 'warning', file: page.relPath, message: 'Source page should have a resource' });
				}
				if (ValidateCommand._isMissing(page.data, 'timestamp') === true) {
					issues.push({ level: 'warning', file: page.relPath, message: 'Source page should have a timestamp' });
				}
			} else {
				for (const key of AUTHORED_RECOMMENDED) {
					if (ValidateCommand._isMissing(page.data, key) === true) {
						issues.push({ level: 'warning', file: page.relPath, message: `missing recommended field: ${key}` });
					}
				}
			}

			for (const link of WikiLink.extract(page.body)) {
				if (link.image === true || WikiLink.isInternal(link.target) === false) {
					continue;
				}
				if (WikiLink.isAbsolute(link.target) === true) {
					issues.push({ level: 'warning', file: page.relPath, message: `absolute link "${link.target}" — use a relative link (run engram_prout fmt)` });
				}
			}
			if (WikiLink.extractWikilinks(page.body).length > 0) {
				issues.push({ level: 'warning', file: page.relPath, message: 'uses [[wikilinks]] — use relative markdown links instead' });
			}
		}

		const errors = issues.filter((issue) => issue.level === 'error');
		const warnings = issues.filter((issue) => issue.level === 'warning');

		if (options.json === true) {
			Reporter.json({ ok: errors.length === 0, checked, errors, warnings });
		} else {
			for (const issue of issues) {
				const line = `${issue.file}: ${issue.message}`;
				if (issue.level === 'error') {
					Reporter.error(line);
				} else {
					Reporter.warn(line);
				}
			}
			if (errors.length === 0 && warnings.length === 0) {
				Reporter.success(`valid — ${checked} page(s) checked`);
			} else {
				Reporter.info(`${errors.length} error(s), ${warnings.length} warning(s), ${checked} page(s) checked`);
			}
		}

		const failed = errors.length > 0 || (options.strict === true && warnings.length > 0);
		return failed === true ? 1 : 0;
	}

	private static _isMissing(data: Record<string, unknown>, key: string): boolean {
		const value = data[key];
		if (value === undefined || value === null) {
			return true;
		}
		if (typeof value === 'string' && value.trim().length === 0) {
			return true;
		}
		return false;
	}
}
