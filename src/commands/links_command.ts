import Path from 'node:path';
import { WikiIndex } from '../core/wiki_index.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	LinksCommand — reports a page outbound, inbound and broken links
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout links` command. */
export type LinksCommandOptions = {
	in: boolean;
	out: boolean;
	broken: boolean;
	json: boolean;
};

/** LinksCommand reports a page outbound, inbound and broken links. */
export class LinksCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(id: string, target: string, options: LinksCommandOptions): Promise<number> {
		const index = await WikiIndex.open(Path.resolve(target), { rebuild: false });
		if (index.get(id) === undefined) {
			Reporter.error(`no such page: ${id}`);
			return 1;
		}

		const outbound = index.outbound(id);
		const inbound = index.inbound(id);
		const broken = index.brokenFrom(id);
		const showAll = options.in === false && options.out === false && options.broken === false;

		if (options.json === true) {
			Reporter.json({
				id,
				outbound: outbound.map((edge) => ({ toId: edge.toId, target: edge.target, broken: edge.broken })),
				inbound,
				broken: broken.map((edge) => edge.target),
			});
			return 0;
		}

		if (options.out === true || showAll === true) {
			Reporter.info(`outbound (${outbound.length}):`);
			for (const edge of outbound) {
				Reporter.info(`  -> ${edge.toId}${edge.broken === true ? '  (broken)' : ''}`);
			}
		}
		if (options.in === true || showAll === true) {
			Reporter.info(`inbound (${inbound.length}):`);
			for (const source of inbound) {
				Reporter.info(`  <- ${source}`);
			}
		}
		if (options.broken === true || showAll === true) {
			if (broken.length > 0) {
				Reporter.warn(`broken (${broken.length}):`);
				for (const edge of broken) {
					Reporter.warn(`  -> ${edge.target}`);
				}
			}
		}
		return 0;
	}
}
