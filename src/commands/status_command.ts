import Path from 'node:path';
import { Bundle } from '../core/bundle.js';
import { WikiConfig } from '../core/wiki_config.js';
import { Health } from '../core/health.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	StatusCommand — prints a dashboard of the wiki
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout status` command. */
export type StatusCommandOptions = {
	json: boolean;
};

/** StatusCommand prints a dashboard of the wiki. */
export class StatusCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(target: string, options: StatusCommandOptions): Promise<number> {
		const root = Path.resolve(target);
		const bundle = new Bundle(root);
		await bundle.load();
		const config = await WikiConfig.load(root).catch(() => null);
		const vocab = new Set((config?.data.types ?? []).map((type) => type.name.toLowerCase()));
		const stats = Health.stats(bundle, vocab);

		if (options.json === true) {
			Reporter.json(stats);
			return 0;
		}

		Reporter.info(`pages:        ${stats.pages}`);
		Reporter.info(`sources:      ${stats.sources} (${stats.unsummarizedSources} without a summary)`);
		Reporter.info(`broken links: ${stats.brokenLinks}`);
		Reporter.info(`orphans:      ${stats.orphans}`);
		Reporter.info(`last log:     ${stats.lastLog ?? '(none)'}`);
		if (stats.byType.length > 0) {
			Reporter.info('by type:');
			for (const entry of stats.byType) {
				Reporter.info(`  ${entry.name}: ${entry.count}`);
			}
		}
		return 0;
	}
}
