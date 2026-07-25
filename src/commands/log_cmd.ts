import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ConceptId } from '../core/concept_id.js';
import { LogWriter } from '../core/log_writer.js';
import { Reporter } from '../core/reporter.js';

const LOG_REL_PATH = 'wiki/log.md';

export type LogOptions = {
	path: string;
	refs: string[];
};

export class LogCmd {
	static async run(verb: string, message: string, options: LogOptions): Promise<number> {
		const root = resolve(options.path);
		const logPath = join(root, ...LOG_REL_PATH.split('/'));
		const current = await LogCmd.readOrDefault(logPath);
		const date = new Date().toISOString().slice(0, 10);
		const next = LogWriter.append(current, { verb, message, date, refs: options.refs }, ConceptId.fromPath(LOG_REL_PATH));
		await writeFile(logPath, next, 'utf8');
		Reporter.success(`logged: ${verb} — ${message}`);
		return 0;
	}

	private static async readOrDefault(logPath: string): Promise<string> {
		try {
			return await readFile(logPath, 'utf8');
		} catch {
			return '# Log\n';
		}
	}
}
