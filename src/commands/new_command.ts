import FsPromises from 'node:fs/promises';
import Path from 'node:path';
import { WikiConfig } from '../core/wiki_config.js';
import { WikiPath } from '../core/wiki_path.js';
import { Slug } from '../core/slug.js';
import { OkfParser } from '../core/okf_parser.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	NewCommand — creates a page from its type template
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout new` command. */
export type NewCommandOptions = {
	path: string;
	title?: string;
	description?: string;
	tags?: string[];
	resource?: string;
	source?: string[];
	status?: string;
};

/** NewCommand creates a page from its type template. */
export class NewCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(type: string, conceptId: string, options: NewCommandOptions): Promise<number> {
		const root = Path.resolve(options.path);
		const config = await WikiConfig.load(root).catch(() => null);
		const typeDef = config?.data.types.find((candidate) => candidate.name.toLowerCase() === type.toLowerCase());
		const canonicalType = typeDef !== undefined ? typeDef.name : type;

		let dir: string;
		let rawSlug: string;
		if (conceptId.includes('/') === true) {
			dir = Path.posix.dirname(conceptId);
			rawSlug = Path.posix.basename(conceptId);
		} else if (typeDef !== undefined) {
			dir = typeDef.dir;
			rawSlug = conceptId;
		} else {
			Reporter.error(`unknown type "${type}" — include the folder in the id, e.g. concepts/${conceptId}`);
			return 1;
		}

		if (typeDef !== undefined && dir !== typeDef.dir) {
			Reporter.error(`type ${canonicalType} belongs in ${typeDef.dir}/, not ${dir}/`);
			return 1;
		}

		const slug = Slug.fromTitle(rawSlug);
		const id = `${dir}/${slug}`;
		const absPath = WikiPath.resolvePageId(root, id);
		if (absPath === null) {
			Reporter.error(`page id "${id}" would land outside the wiki`);
			return 1;
		}
		if (await NewCommand._pathExists(absPath) === true) {
			Reporter.error(`page already exists: ${id}`);
			return 1;
		}

		const content = NewCommand._render(canonicalType, slug, typeDef?.conventionalSections ?? [], options);
		await FsPromises.mkdir(Path.dirname(absPath), { recursive: true });
		await FsPromises.writeFile(absPath, content, 'utf8');
		Reporter.success(`created ${id}`);
		Reporter.info('next: fill it in, then run engram_prout index && engram_prout validate');
		return 0;
	}

	private static _render(type: string, slug: string, sections: string[], options: NewCommandOptions): string {
		const now = new Date().toISOString();
		const data: Record<string, unknown> = { type };
		if (type === 'Source') {
			if (options.title !== undefined) {
				data['title'] = options.title;
			}
			if (options.resource !== undefined) {
				data['resource'] = options.resource;
			}
			data['timestamp'] = now;
		} else {
			data['title'] = options.title ?? NewCommand._titleize(slug);
			if (options.description !== undefined) {
				data['description'] = options.description;
			}
			if (options.resource !== undefined) {
				data['resource'] = options.resource;
			}
			if (options.tags !== undefined && options.tags.length > 0) {
				data['tags'] = options.tags;
			}
			data['timestamp'] = now;
			data['updated'] = now;
			if (options.source !== undefined && options.source.length > 0) {
				data['sources'] = options.source;
			}
			data['status'] = options.status ?? 'stub';
		}
		const body = sections.length > 0 ? `${sections.map((heading) => `${heading}\n`).join('\n')}` : '';
		return OkfParser.serialize(data, body);
	}

	private static _titleize(slug: string): string {
		return slug
			.split('_')
			.filter((word) => word.length > 0)
			.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
			.join(' ');
	}

	private static async _pathExists(target: string): Promise<boolean> {
		try {
			await FsPromises.access(target);
			return true;
		} catch {
			return false;
		}
	}
}
