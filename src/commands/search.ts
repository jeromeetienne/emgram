import { resolve } from 'node:path';
import { WikiIndex } from '../core/wiki_index.js';
import { Reporter } from '../core/reporter.js';

export type SearchOptions = {
	limit: number;
	json: boolean;
};

export class Search {
	static async run(query: string, target: string, options: SearchOptions): Promise<number> {
		const index = await WikiIndex.open(resolve(target), { rebuild: false });
		const results = index.search(query, options.limit);
		if (options.json === true) {
			Reporter.json(results.map((result) => ({
				id: result.id,
				score: Number(result.score.toFixed(4)),
				title: result.page.title,
				description: result.page.description,
			})));
			return 0;
		}
		if (results.length === 0) {
			Reporter.info(`no matches for "${query}"`);
			return 0;
		}
		for (const result of results) {
			const label = result.page.title.length > 0 ? result.page.title : result.id;
			Reporter.info(`${result.score.toFixed(2)}  ${result.id}  — ${label}`);
		}
		return 0;
	}
}
