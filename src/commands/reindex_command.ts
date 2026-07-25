import Path from 'node:path';
import { WikiIndex } from '../core/wiki_index.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	ReindexCommand — rebuilds the search and link cache
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** ReindexCommand rebuilds the search and link cache. */
export class ReindexCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(target: string): Promise<number> {
		const stats = await WikiIndex.reindex(Path.resolve(target));
		Reporter.success(`reindexed ${stats.pages} page(s), ${stats.terms} term(s)`);
		return 0;
	}
}
