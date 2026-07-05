import { resolve } from 'node:path';
import { WikiIndex } from '../core/wiki_index.js';
import { Reporter } from '../core/reporter.js';

export class Reindex {
	static async run(target: string): Promise<number> {
		const stats = await WikiIndex.reindex(resolve(target));
		Reporter.success(`reindexed ${stats.pages} page(s), ${stats.terms} term(s)`);
		return 0;
	}
}
