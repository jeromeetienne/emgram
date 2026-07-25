import Path from 'node:path';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	WikiPath — turns a page id into a file path that cannot leave the wiki folder
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

export class WikiPath {
	/**
	 * The absolute file path for a page id, or null when the id resolves to
	 * somewhere outside the wiki folder (for example an id containing "..").
	 */
	static resolvePageId(root: string, pageId: string): string | null {
		const absPath = Path.resolve(root, `${pageId}.md`);
		if (WikiPath.isInside(root, absPath) === false) {
			return null;
		}
		return absPath;
	}

	/** True when absPath sits strictly under root. */
	static isInside(root: string, absPath: string): boolean {
		const relPath = Path.relative(Path.resolve(root), absPath);
		if (relPath.length === 0) {
			return false;
		}
		if (Path.isAbsolute(relPath) === true) {
			return false;
		}
		if (relPath === '..' || relPath.startsWith(`..${Path.sep}`) === true) {
			return false;
		}
		return true;
	}
}
