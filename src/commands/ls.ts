import { resolve } from 'node:path';
import { WikiIndex } from '../core/wiki_index.js';
import { Reporter } from '../core/reporter.js';

export type LsOptions = {
	type?: string;
	tag?: string;
	json: boolean;
};

export class Ls {
	static async run(target: string, options: LsOptions): Promise<number> {
		const index = await WikiIndex.open(resolve(target), { rebuild: false });
		const pages = index.list({ type: options.type, tag: options.tag }).slice().sort((a, b) => a.id.localeCompare(b.id));
		if (options.json === true) {
			Reporter.json(pages.map((page) => ({ id: page.id, type: page.type, title: page.title, tags: page.tags })));
			return 0;
		}
		if (pages.length === 0) {
			Reporter.info('no pages match');
			return 0;
		}
		for (const page of pages) {
			Reporter.info(`${page.id}  [${page.type}]  ${page.title}`);
		}
		return 0;
	}
}
