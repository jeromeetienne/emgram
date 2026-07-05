import { readdir, readFile } from 'node:fs/promises';
import { basename, join, relative, resolve } from 'node:path';
import { OkfParser } from '../core/okf_parser.js';
import { Reporter } from '../core/reporter.js';
import { RESERVED_FILENAMES, SCHEMA_FILENAME } from '../core/okf_schemas.js';

export type ValidateOptions = {
	json: boolean;
	strict: boolean;
};

type ValidateIssue = {
	level: 'error' | 'warning';
	file: string;
	message: string;
};

const SKIP_DIRS = new Set(['.git', '.engram', 'node_modules', 'dist']);
const RESERVED: readonly string[] = RESERVED_FILENAMES;

export class Validate {
	static async run(target: string, options: ValidateOptions): Promise<number> {
		const root = resolve(target);
		const files = await Validate.walk(root);
		const issues: ValidateIssue[] = [];
		let checked = 0;

		for (const file of files) {
			const base = basename(file);
			if (base === SCHEMA_FILENAME || RESERVED.includes(base) === true) {
				continue;
			}
			checked += 1;
			const text = await readFile(file, 'utf8');
			const parsed = OkfParser.parse(text);
			const type = parsed.data['type'];
			if (typeof type !== 'string' || type.trim().length === 0) {
				issues.push({
					level: 'error',
					file: relative(root, file),
					message: 'missing or empty required field: type',
				});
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

	private static async walk(dir: string): Promise<string[]> {
		const out: string[] = [];
		const entries = await readdir(dir, { withFileTypes: true });
		for (const entry of entries) {
			if (entry.isDirectory() === true) {
				if (SKIP_DIRS.has(entry.name) === true) {
					continue;
				}
				out.push(...(await Validate.walk(join(dir, entry.name))));
				continue;
			}
			if (entry.isFile() === true && entry.name.endsWith('.md') === true) {
				out.push(join(dir, entry.name));
			}
		}
		return out;
	}
}
