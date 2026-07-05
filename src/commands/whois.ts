import { resolve } from 'node:path';
import { WikiIndex } from '../core/wiki_index.js';
import { Reporter } from '../core/reporter.js';

export type WhoisOptions = {
	json: boolean;
};

export class Whois {
	static async run(name: string, target: string, options: WhoisOptions): Promise<number> {
		const index = await WikiIndex.open(resolve(target), { rebuild: false });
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
