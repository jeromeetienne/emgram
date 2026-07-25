import Path from 'node:path';
import { WikiIndex } from '../core/wiki_index.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	ShowCommand — prints a page frontmatter and links
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout show` command. */
export type ShowCommandOptions = {
	json: boolean;
};

/** ShowCommand prints a page frontmatter and links. */
export class ShowCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(id: string, target: string, options: ShowCommandOptions): Promise<number> {
		const index = await WikiIndex.open(Path.resolve(target), { rebuild: false });
		const page = index.get(id);
		if (page === undefined) {
			Reporter.error(`no such page: ${id}`);
			return 1;
		}

		const outbound = index.outbound(id).map((edge) => edge.toId);
		const inbound = index.inbound(id);

		if (options.json === true) {
			Reporter.json({
				id: page.id,
				type: page.type,
				title: page.title,
				description: page.description,
				tags: page.tags,
				aliases: page.aliases,
				outbound,
				inbound,
			});
			return 0;
		}

		Reporter.info(`${page.id}`);
		Reporter.info(`  type:        ${page.type}`);
		Reporter.info(`  title:       ${page.title}`);
		Reporter.info(`  description: ${page.description}`);
		if (page.tags.length > 0) {
			Reporter.info(`  tags:        ${page.tags.join(', ')}`);
		}
		if (page.aliases.length > 0) {
			Reporter.info(`  aliases:     ${page.aliases.join(', ')}`);
		}
		Reporter.info(`  outbound:    ${outbound.length > 0 ? outbound.join(', ') : '(none)'}`);
		Reporter.info(`  inbound:     ${inbound.length > 0 ? inbound.join(', ') : '(none)'}`);
		return 0;
	}
}
