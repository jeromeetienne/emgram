import { resolve } from 'node:path';
import { Bundle } from '../core/bundle.js';
import { WikiConfig } from '../core/wiki_config.js';
import { Health } from '../core/health.js';
import { Reporter } from '../core/reporter.js';

export type LintOptions = {
	json: boolean;
};

export class Lint {
	static async run(target: string, options: LintOptions): Promise<number> {
		const root = resolve(target);
		const bundle = new Bundle(root);
		await bundle.load();
		const config = await WikiConfig.load(root).catch(() => null);
		const vocab = new Set((config?.data.types ?? []).map((type) => type.name.toLowerCase()));
		const signals = Health.analyze(bundle, vocab);
		const errors = signals.filter((signal) => signal.level === 'error');

		if (options.json === true) {
			Reporter.json({ ok: errors.length === 0, count: signals.length, signals });
			return errors.length > 0 ? 1 : 0;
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
		return errors.length > 0 ? 1 : 0;
	}
}
