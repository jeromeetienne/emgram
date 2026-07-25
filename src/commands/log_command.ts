import FsPromises from 'node:fs/promises';
import Path from 'node:path';
import { ConceptId } from '../core/concept_id.js';
import { LogWriter } from '../core/log_writer.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	LogCommand — appends a dated entry to the log page
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

const LOG_REL_PATH = 'wiki/log.md';

/** Options for the `engram_prout log` command. */
export type LogCommandOptions = {
	path: string;
	refs: string[];
};

/** LogCommand appends a dated entry to the log page. */
export class LogCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(verb: string, message: string, options: LogCommandOptions): Promise<number> {
		const root = Path.resolve(options.path);
		const logPath = Path.join(root, ...LOG_REL_PATH.split('/'));
		const current = await LogCommand._readOrDefault(logPath);
		const date = new Date().toISOString().slice(0, 10);
		const next = LogWriter.append(current, { verb, message, date, refs: options.refs }, ConceptId.fromPath(LOG_REL_PATH));
		await FsPromises.writeFile(logPath, next, 'utf8');
		Reporter.success(`logged: ${verb} — ${message}`);
		return 0;
	}

	private static async _readOrDefault(logPath: string): Promise<string> {
		try {
			return await FsPromises.readFile(logPath, 'utf8');
		} catch {
			return '# Log\n';
		}
	}
}
