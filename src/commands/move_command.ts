import FsPromises from 'node:fs/promises';
import Path from 'node:path';
import { Bundle, type LoadedPage } from '../core/bundle.js';
import { OkfParser } from '../core/okf_parser.js';
import { WikiLink } from '../core/wiki_link.js';
import { WikiPath } from '../core/wiki_path.js';
import { Reporter } from '../core/reporter.js';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	MoveCommand — renames a page and fixes every link and reference to it
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** Options for the `engram_prout move` command. */
export type MoveCommandOptions = {
	path: string;
	dryRun: boolean;
};

type FileChange = {
	relPath: string;
	content: string;
	note: string;
};

const LINK_RE = /(!?)\[([^\]]*)\]\(([^)]+)\)/g;

/** MoveCommand renames a page and fixes every link and reference to it. */
export class MoveCommand {
	/** Runs the command. Returns the process exit code. */
	static async run(oldId: string, newId: string, options: MoveCommandOptions): Promise<number> {
		const root = Path.resolve(options.path);
		const bundle = new Bundle(root);
		await bundle.load();

		const moving = bundle.byId(oldId);
		if (moving === undefined || moving.kind !== 'concept') {
			Reporter.error(`no such page: ${oldId}`);
			return 1;
		}
		if (bundle.hasId(newId) === true) {
			Reporter.error(`target already exists: ${newId}`);
			return 1;
		}
		const movedAbsPath = WikiPath.resolvePageId(root, newId);
		if (movedAbsPath === null) {
			Reporter.error(`target "${newId}" would land outside the wiki`);
			return 1;
		}
		// On a filesystem that ignores letter case, a target that is a different id
		// can still be an existing file — overwriting it would lose that page.
		const targetIsMovingPage = await MoveCommand._isSameFile(moving.absPath, movedAbsPath);
		if (targetIsMovingPage === false && await MoveCommand._pathExists(movedAbsPath) === true) {
			Reporter.error(`target file already exists: ${newId}.md`);
			return 1;
		}

		const movingIsSource = MoveCommand._isSource(moving);
		const movedBody = movingIsSource === true ? moving.body : MoveCommand._rebaseOutbound(oldId, newId, moving.body);
		const movedContent = movingIsSource === true
			? await FsPromises.readFile(moving.absPath, 'utf8')
			: OkfParser.serialize(moving.data, movedBody);
		const movedChange: FileChange = { relPath: `${newId}.md`, content: movedContent, note: `move from ${oldId}` };

		const changes: FileChange[] = [];
		for (const page of bundle.concepts()) {
			if (page.id === oldId) {
				continue;
			}
			const isSource = MoveCommand._isSource(page);
			const newData = MoveCommand._rewriteRefs(page.data, oldId, newId);
			const dataChanged = JSON.stringify(newData) !== JSON.stringify(page.data);
			if (isSource === true) {
				if (dataChanged === true) {
					Reporter.warn(`not editing immutable source with a reference to ${oldId}: ${page.id}`);
				}
				continue;
			}
			const newBody = MoveCommand._retargetInbound(page.id, page.body, oldId, newId);
			if (newBody === page.body && dataChanged === false) {
				continue;
			}
			changes.push({ relPath: page.relPath, content: OkfParser.serialize(newData, newBody), note: 'relink' });
		}

		if (options.dryRun === true) {
			Reporter.info(`move ${oldId} -> ${newId}`);
			for (const change of [movedChange, ...changes]) {
				Reporter.info(`  ${change.note}: ${change.relPath}`);
			}
			Reporter.info(`${changes.length + 1} file(s) would change — remove --dry-run to apply`);
			return 0;
		}

		for (const change of changes) {
			const absPath = Path.join(root, change.relPath);
			await FsPromises.mkdir(Path.dirname(absPath), { recursive: true });
			await FsPromises.writeFile(absPath, change.content, 'utf8');
		}
		await MoveCommand._writeMovedPage(moving.absPath, movedAbsPath, movedChange.content, targetIsMovingPage);

		const broken = await MoveCommand._brokenAfter(root);
		Reporter.success(`moved ${oldId} -> ${newId}; updated ${changes.length} other file(s)`);
		Reporter.info('next: run engram_prout index to refresh the catalog');
		if (broken.length > 0) {
			for (const detail of broken) {
				Reporter.warn(`broken link after move: ${detail}`);
			}
			return 1;
		}
		return 0;
	}

	/**
	 * Write the moved page and remove the old one. When the two paths are the same
	 * file — a rename that only changes letter case on a filesystem that ignores
	 * case — writing then deleting would destroy the page, so go through a
	 * temporary file and rename it into place instead.
	 */
	private static async _writeMovedPage(fromAbsPath: string, toAbsPath: string, content: string, isSameFile: boolean): Promise<void> {
		await FsPromises.mkdir(Path.dirname(toAbsPath), { recursive: true });
		if (isSameFile === false) {
			await FsPromises.writeFile(toAbsPath, content, 'utf8');
			await FsPromises.rm(fromAbsPath);
			return;
		}
		const tempPath = `${toAbsPath}.engram_prout-move`;
		await FsPromises.writeFile(tempPath, content, 'utf8');
		await FsPromises.rm(fromAbsPath);
		await FsPromises.rename(tempPath, toAbsPath);
	}

	private static async _isSameFile(leftPath: string, rightPath: string): Promise<boolean> {
		try {
			const [left, right] = await Promise.all([FsPromises.stat(leftPath), FsPromises.stat(rightPath)]);
			return left.dev === right.dev && left.ino === right.ino;
		} catch {
			return false;
		}
	}

	private static async _pathExists(target: string): Promise<boolean> {
		try {
			await FsPromises.stat(target);
			return true;
		} catch {
			return false;
		}
	}

	private static _isSource(page: LoadedPage): boolean {
		return page.data['type'] === 'Source' || page.relPath.startsWith('sources/');
	}

	private static _rebaseOutbound(oldId: string, newId: string, body: string): string {
		return body.replace(LINK_RE, (full, bang: string, text: string, rawTarget: string) => {
			const rewritten = MoveCommand._rewriteTarget(rawTarget.trim(), (toId) => toId, oldId, newId);
			if (rewritten === null || bang === '!') {
				return full;
			}
			return `[${text}](${rewritten})`;
		});
	}

	private static _retargetInbound(fromId: string, body: string, oldId: string, newId: string): string {
		return body.replace(LINK_RE, (full, bang: string, text: string, rawTarget: string) => {
			if (bang === '!') {
				return full;
			}
			const target = rawTarget.trim();
			if (WikiLink.isInternal(target) === false || WikiLink.isAbsolute(target) === true) {
				return full;
			}
			const anchorIndex = target.indexOf('#');
			const pathPart = anchorIndex >= 0 ? target.slice(0, anchorIndex) : target;
			const anchor = anchorIndex >= 0 ? target.slice(anchorIndex) : '';
			if (pathPart.length === 0) {
				return full;
			}
			const toId = WikiLink.resolve(fromId, target);
			if (toId !== oldId) {
				return full;
			}
			return `[${text}](${WikiLink.toRelative(fromId, newId)}${anchor})`;
		});
	}

	private static _rewriteTarget(target: string, mapId: (toId: string) => string, baseOldId: string, baseNewId: string): string | null {
		if (WikiLink.isInternal(target) === false || WikiLink.isAbsolute(target) === true) {
			return null;
		}
		const anchorIndex = target.indexOf('#');
		const pathPart = anchorIndex >= 0 ? target.slice(0, anchorIndex) : target;
		const anchor = anchorIndex >= 0 ? target.slice(anchorIndex) : '';
		if (pathPart.length === 0) {
			return null;
		}
		const toId = WikiLink.resolve(baseOldId, target);
		if (toId === null) {
			return null;
		}
		return `${WikiLink.toRelative(baseNewId, mapId(toId))}${anchor}`;
	}

	private static _rewriteRefs(data: Record<string, unknown>, oldId: string, newId: string): Record<string, unknown> {
		const next: Record<string, unknown> = { ...data };
		const sources = data['sources'];
		if (Array.isArray(sources) === true) {
			next['sources'] = (sources as unknown[]).map((entry) => (entry === oldId ? newId : entry));
		}
		if (data['superseded_by'] === oldId) {
			next['superseded_by'] = newId;
		}
		if (data['resource'] === oldId || data['resource'] === `${oldId}.md`) {
			next['resource'] = newId;
		}
		return next;
	}

	private static async _brokenAfter(root: string): Promise<string[]> {
		const bundle = new Bundle(root);
		await bundle.load();
		const ids = new Set(bundle.all().map((page) => page.id));
		const broken: string[] = [];
		for (const page of bundle.concepts()) {
			for (const link of WikiLink.extract(page.body)) {
				if (link.image === true || WikiLink.isInternal(link.target) === false) {
					continue;
				}
				const pathPart = link.target.split('#')[0];
				if (pathPart.length === 0) {
					continue;
				}
				const toId = WikiLink.resolve(page.id, link.target);
				if (toId !== null && ids.has(toId) === false) {
					broken.push(`${page.id} -> ${link.target}`);
				}
			}
		}
		return broken;
	}
}
