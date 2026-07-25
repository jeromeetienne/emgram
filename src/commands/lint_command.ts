import Path from 'node:path';
import { Bundle } from '../core/bundle.js';
import { WikiConfig } from '../core/wiki_config.js';
import { Health } from '../core/health.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	LintCommand — reports the mechanical health signals of a wiki
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout lint` command. */
export type LintCommandOptions = {
	json: boolean;
	strict: boolean;
};

/** LintCommand reports the mechanical health signals of a wiki. */
export class LintCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(target: string, options: LintCommandOptions): Promise<number> {
		const root = Path.resolve(target);
		const bundle = new Bundle(root);
		await bundle.load();
		const config = await WikiConfig.load(root).catch(() => null);
		const vocab = new Set((config?.data.types ?? []).map((type) => type.name.toLowerCase()));
		const signals = Health.analyze(bundle, vocab);
		const errors = signals.filter((signal) => signal.level === 'error');
		const failed = errors.length > 0 || (options.strict === true && signals.length > 0);

		if (options.json === true) {
			Reporter.json({ ok: failed === false, count: signals.length, signals });
			return failed === true ? 1 : 0;
		}

		if (signals.length === 0) {
			Reporter.success('no issues found');
			return 0;
		}
		for (const signal of signals) {
			const line = `${signal.kind}  ${signal.id}: ${signal.detail}`;
			if (signal.level === 'error') {
				Reporter.error(line);
			} else {
				Reporter.warn(line);
			}
		}
		Reporter.info(`${errors.length} error(s), ${signals.length - errors.length} warning(s)`);
		return failed === true ? 1 : 0;
	}
}
