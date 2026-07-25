import FsPromises from 'node:fs/promises';
import Path from 'node:path';
import { Bundle, type LoadedPage } from '../core/bundle.js';
import { OkfParser } from '../core/okf_parser.js';
import { WikiLink } from '../core/wiki_link.js';
import { ConceptId } from '../core/concept_id.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	FmtCommand — canonicalizes page frontmatter and rewrites links to relative form
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout fmt` command. */
export type FmtCommandOptions = {
	check: boolean;
};

const KEY_ORDER = [
	'type',
	'title',
	'description',
	'resource',
	'tags',
	'timestamp',
	'updated',
	'sources',
	'aliases',
	'status',
	'superseded_by',
];

const LINK_RE = /(!?)\[([^\]]*)\]\(([^)]+)\)/g;

/** FmtCommand canonicalizes page frontmatter and rewrites links to relative form. */
export class FmtCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(target: string, options: FmtCommandOptions): Promise<number> {
		const root = Path.resolve(target);
		const bundle = new Bundle(root);
		await bundle.load();
		const changed: string[] = [];

		for (const page of bundle.concepts()) {
			if (page.error !== null || FmtCommand._isRawSource(page) === true) {
				continue;
			}
			const current = await FsPromises.readFile(page.absPath, 'utf8');
			const formatted = FmtCommand._format(page);
			if (formatted === current) {
				continue;
			}
			changed.push(page.relPath);
			if (options.check === false) {
				await FsPromises.writeFile(page.absPath, formatted, 'utf8');
			}
		}

		if (options.check === true) {
			if (changed.length === 0) {
				Reporter.success('formatting is up to date');
				return 0;
			}
			for (const file of changed) {
				Reporter.warn(`${file}: needs formatting`);
			}
			Reporter.info(`${changed.length} file(s) would change — run engram_prout fmt`);
			return 1;
		}

		if (changed.length === 0) {
			Reporter.success('nothing to format');
		} else {
			Reporter.success(`formatted ${changed.length} file(s)`);
		}
		return 0;
	}

	private static _isRawSource(page: LoadedPage): boolean {
		return page.data['type'] === 'Source' || page.relPath.startsWith('sources/');
	}

	private static _format(page: LoadedPage): string {
		const data = FmtCommand._reorder(page.data);
		const body = FmtCommand._relativizeLinks(page.id, page.body);
		return OkfParser.serialize(data, body);
	}

	private static _reorder(data: Record<string, unknown>): Record<string, unknown> {
		const out: Record<string, unknown> = {};
		for (const key of KEY_ORDER) {
			if (key in data) {
				out[key] = data[key];
			}
		}
		for (const key of Object.keys(data)) {
			if (key in out === false) {
				out[key] = data[key];
			}
		}
		return out;
	}

	private static _relativizeLinks(fromId: string, body: string): string {
		return body.replace(LINK_RE, (full, bang: string, text: string, rawTarget: string) => {
			if (bang === '!') {
				return full;
			}
			const target = rawTarget.trim();
			if (WikiLink.isInternal(target) === false || WikiLink.isAbsolute(target) === false) {
				return full;
			}
			const anchorIndex = target.indexOf('#');
			const pathPart = anchorIndex >= 0 ? target.slice(0, anchorIndex) : target;
			const anchor = anchorIndex >= 0 ? target.slice(anchorIndex) : '';
			const toId = ConceptId.fromPath(pathPart.slice(1));
			const relative = WikiLink.toRelative(fromId, toId);
			return `${bang}[${text}](${relative}${anchor})`;
		});
	}
}
