import { posix } from 'node:path';
import { Bundle, type LoadedPage } from './bundle.js';
import { ConceptId } from './concept_id.js';
import { OKF_VERSION } from './okf_schemas.js';

export type GeneratedIndex = {
	path: string;
	content: string;
};

export class IndexBuilder {
	static buildAll(bundle: Bundle): GeneratedIndex[] {
		const indexDirs = new Set<string>();
		for (const page of bundle.all()) {
			if (page.kind === 'reserved' && posix.basename(page.relPath) === 'index.md') {
				indexDirs.add(IndexBuilder.dirOf(page.relPath));
			}
		}

		const pagesByDir = new Map<string, LoadedPage[]>();
		for (const page of bundle.concepts()) {
			const dir = IndexBuilder.dirOf(page.relPath);
			const list = pagesByDir.get(dir) ?? [];
			list.push(page);
			pagesByDir.set(dir, list);
		}

		const contentDirs = new Set<string>([...indexDirs, ...pagesByDir.keys()]);
		const results: GeneratedIndex[] = [];
		for (const dir of [...contentDirs].sort()) {
			const pages = (pagesByDir.get(dir) ?? []).slice().sort(IndexBuilder.byTitle);
			const childDirs = [...contentDirs]
				.filter((candidate) => candidate !== dir && IndexBuilder.parentOf(candidate) === dir)
				.sort();
			const content = IndexBuilder.render(dir, pages, childDirs, pagesByDir);
			const path = dir === '' ? 'index.md' : `${dir}/index.md`;
			results.push({ path, content });
		}
		return results;
	}

	private static render(dir: string, pages: LoadedPage[], childDirs: string[], pagesByDir: Map<string, LoadedPage[]>): string {
		const isRoot = dir === '';
		const header = isRoot ? `---\nokf_version: "${OKF_VERSION}"\n---\n\n# Wiki` : `# ${posix.basename(dir)}`;
		const bullets: string[] = [];
		for (const child of childDirs) {
			const count = (pagesByDir.get(child) ?? []).length;
			bullets.push(IndexBuilder.folderBullet(child, count));
		}
		for (const page of pages) {
			bullets.push(IndexBuilder.pageBullet(page));
		}
		const body = bullets.length > 0 ? bullets.join('\n') : 'Nothing here yet.';
		return `${header}\n\n${body}\n`;
	}

	private static folderBullet(childDir: string, count: number): string {
		const name = posix.basename(childDir);
		const suffix = count === 1 ? '1 page' : `${count} pages`;
		return `* [${name}/](${name}/index.md) - ${suffix}`;
	}

	private static pageBullet(page: LoadedPage): string {
		const slug = ConceptId.base(page.id);
		const title = IndexBuilder.titleOf(page);
		const description = page.data['description'];
		if (typeof description === 'string' && description.trim().length > 0) {
			return `* [${title}](${slug}.md) - ${description.trim()}`;
		}
		return `* [${title}](${slug}.md)`;
	}

	private static titleOf(page: LoadedPage): string {
		const title = page.data['title'];
		if (typeof title === 'string' && title.trim().length > 0) {
			return title.trim();
		}
		return ConceptId.base(page.id);
	}

	private static byTitle(a: LoadedPage, b: LoadedPage): number {
		return IndexBuilder.titleOf(a).toLowerCase().localeCompare(IndexBuilder.titleOf(b).toLowerCase());
	}

	private static dirOf(relPath: string): string {
		const dir = posix.dirname(relPath);
		return dir === '.' ? '' : dir;
	}

	private static parentOf(dir: string): string {
		const parent = posix.dirname(dir);
		return parent === '.' ? '' : parent;
	}
}
