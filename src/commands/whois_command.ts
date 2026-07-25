import Path from 'node:path';
import { WikiIndex } from '../core/wiki_index.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	WhoisCommand — resolves a name or alias to matching pages
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout whois` command. */
export type WhoisCommandOptions = {
	json: boolean;
};

/** WhoisCommand resolves a name or alias to matching pages. */
export class WhoisCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(name: string, target: string, options: WhoisCommandOptions): Promise<number> {
		const index = await WikiIndex.open(Path.resolve(target), { rebuild: false });
		const matches = index.whois(name);
		if (options.json === true) {
			Reporter.json(matches.map((page) => ({ id: page.id, type: page.type, title: page.title, aliases: page.aliases })));
			return 0;
		}
		if (matches.length === 0) {
			Reporter.info(`no page found for "${name}"`);
			return 0;
		}
		for (const page of matches) {
			Reporter.info(`${page.id}  [${page.type}]  ${page.title}`);
		}
		return 0;
	}
}
