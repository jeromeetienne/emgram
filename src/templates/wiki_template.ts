import FsPromises from 'node:fs/promises';
import Path from 'node:path';
import Url from 'node:url';

///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////
//	WikiTemplate — copies template_wiki/ into a new wiki, filling in the placeholders
///////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////

/** One file of a new wiki: the path relative to the wiki root, and its content. */
export type WikiFile = {
	path: string;
	content: string;
};

/** The values substituted into the template while it is copied. */
export type WikiTemplateParams = {
	date: string;
	engramProutVersion: string;
};

/**
 * The template lives at template_wiki/ in the package root, as a folder of real
 * markdown and JSON files that mirrors the wiki being created. It is reached the
 * same way from src/templates/ and from the compiled dist/templates/.
 */
const TEMPLATE_ROOT = Url.fileURLToPath(new URL('../../template_wiki', import.meta.url));

/**
 * A path segment written as dot_<name> in the template becomes .<name> in the
 * created wiki. Only .gitignore needs this: npm pack drops a file of that name
 * from the published tarball, while a folder such as .engram_prout/ survives and
 * is stored under its real name.
 */
const DOT_PREFIX = 'dot_';

/** WikiTemplate copies template_wiki/ into a new wiki, filling in the placeholders. */
export class WikiTemplate {
	/**
	 * Reads the whole template and returns the files a new wiki is made of, with
	 * the placeholders already substituted. Paths are relative to the wiki root
	 * and use forward slashes.
	 */
	static async files(params: WikiTemplateParams): Promise<WikiFile[]> {
		const templatePaths = await WikiTemplate._walk(TEMPLATE_ROOT);
		const files: WikiFile[] = [];
		for (const templatePath of templatePaths) {
			const raw = await FsPromises.readFile(Path.join(TEMPLATE_ROOT, templatePath), 'utf8');
			files.push({
				path: WikiTemplate._targetPath(templatePath),
				content: WikiTemplate._substitute(raw, params),
			});
		}
		return files;
	}

	///////////////////////////////////////////////////////////////////////////////
	///////////////////////////////////////////////////////////////////////////////
	//	Helpers
	///////////////////////////////////////////////////////////////////////////////
	///////////////////////////////////////////////////////////////////////////////

	/** Lists every file under dir, as forward-slash paths relative to dir, sorted. */
	private static async _walk(dir: string): Promise<string[]> {
		const entries = await FsPromises.readdir(dir, { withFileTypes: true, recursive: true });
		const paths: string[] = [];
		for (const entry of entries) {
			if (entry.isFile() === false) {
				continue;
			}
			const absPath = Path.join(entry.parentPath, entry.name);
			paths.push(Path.relative(dir, absPath).split(Path.sep).join('/'));
		}
		paths.sort();
		return paths;
	}

	/** Maps every dot_<name> segment of a template path back to .<name>. */
	private static _targetPath(templatePath: string): string {
		return templatePath
			.split('/')
			.map((segment) => (segment.startsWith(DOT_PREFIX) === true ? `.${segment.slice(DOT_PREFIX.length)}` : segment))
			.join('/');
	}

	private static _substitute(content: string, params: WikiTemplateParams): string {
		return content
			.split('{{DATE}}')
			.join(params.date)
			.split('{{ENGRAM_PROUT_VERSION}}')
			.join(params.engramProutVersion);
	}
}
