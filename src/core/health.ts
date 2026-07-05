import { posix } from 'node:path';
import { Bundle, type LoadedPage } from './bundle.js';
import { LinkGraph, type LinkEdge } from './link_graph.js';
import { WikiLink } from './wiki_link.js';

export type LintLevel = 'error' | 'warning';

export type LintSignal = {
	level: LintLevel;
	kind: string;
	id: string;
	detail: string;
};

export type StatusStats = {
	pages: number;
	byType: Array<{ name: string; count: number }>;
	byDir: Array<{ name: string; count: number }>;
	sources: number;
	unsummarizedSources: number;
	brokenLinks: number;
	orphans: number;
	lastLog: string | null;
};

const LOG_DATE_RE = /^##\s+(\d{4}-\d{2}-\d{2})/;

export class Health {
	static analyze(bundle: Bundle, typeVocab: Set<string>): LintSignal[] {
		const concepts = bundle.concepts().filter((page) => page.error === null);
		const ids = new Set(bundle.all().map((page) => page.id));
		const graph = new LinkGraph(Health.buildEdges(concepts, ids));
		const timestampById = new Map<string, string>();
		for (const page of concepts) {
			const ts = page.data['timestamp'];
			if (typeof ts === 'string') {
				timestampById.set(page.id, ts);
			}
		}

		const referenced = Health.referencedIds(concepts, graph);
		const signals: LintSignal[] = [];
		const seen = new Set<string>();
		const add = (signal: LintSignal): void => {
			const key = `${signal.kind}|${signal.id}|${signal.detail}`;
			if (seen.has(key) === false) {
				seen.add(key);
				signals.push(signal);
			}
		};

		for (const edge of graph.allBroken()) {
			add({ level: 'warning', kind: 'broken-link', id: edge.from, detail: `link "${edge.target}" points to nothing` });
		}

		for (const page of concepts) {
			const type = typeof page.data['type'] === 'string' ? (page.data['type'] as string) : '';
			const sources = Health.stringArray(page.data['sources']);
			for (const ref of sources) {
				if (ids.has(ref) === false) {
					add({ level: 'warning', kind: 'dangling-source-ref', id: page.id, detail: `sources references missing page "${ref}"` });
				}
			}
			if (typeVocab.size > 0 && type.length > 0 && typeVocab.has(type.toLowerCase()) === false) {
				add({ level: 'warning', kind: 'off-vocabulary-type', id: page.id, detail: `type "${type}" is not in the configured vocabulary` });
			}
			const updated = page.data['updated'];
			if (typeof updated === 'string' && sources.length > 0) {
				const newest = Health.newestTimestamp(sources, timestampById);
				if (newest !== null && Date.parse(newest) > Date.parse(updated)) {
					add({ level: 'warning', kind: 'stale', id: page.id, detail: `a cited source (${newest}) is newer than this page (updated ${updated})` });
				}
			}
			if (referenced.has(page.id) === false) {
				add({ level: 'warning', kind: 'orphan', id: page.id, detail: 'no page links to it' });
			}
		}

		for (const source of concepts.filter((page) => page.data['type'] === 'Source')) {
			if (Health.hasSummary(source.id, concepts, graph) === false) {
				add({ level: 'warning', kind: 'source-without-summary', id: source.id, detail: 'no Source Summary references this source' });
			}
		}

		for (const group of Health.duplicateTitles(concepts)) {
			for (const id of group.ids) {
				add({ level: 'warning', kind: 'duplicate-title', id, detail: `title "${group.title}" is shared by ${group.ids.length} pages` });
			}
		}

		for (const dir of Health.dirsMissingIndex(bundle)) {
			add({ level: 'warning', kind: 'missing-index', id: `${dir}/index.md`, detail: `folder "${dir}" has pages but no index.md` });
		}

		return signals;
	}

	static stats(bundle: Bundle, typeVocab: Set<string>): StatusStats {
		const concepts = bundle.concepts().filter((page) => page.error === null);
		const signals = Health.analyze(bundle, typeVocab);
		const byType = Health.countBy(concepts, (page) => (typeof page.data['type'] === 'string' ? (page.data['type'] as string) : '(none)'));
		const byDir = Health.countBy(concepts, (page) => {
			const dir = posix.dirname(page.relPath);
			return dir === '.' ? '(root)' : dir;
		});
		const sources = concepts.filter((page) => page.data['type'] === 'Source').length;
		return {
			pages: concepts.length,
			byType,
			byDir,
			sources,
			unsummarizedSources: signals.filter((signal) => signal.kind === 'source-without-summary').length,
			brokenLinks: signals.filter((signal) => signal.kind === 'broken-link').length,
			orphans: signals.filter((signal) => signal.kind === 'orphan').length,
			lastLog: Health.lastLogDate(bundle),
		};
	}

	private static buildEdges(concepts: LoadedPage[], ids: Set<string>): LinkEdge[] {
		const edges: LinkEdge[] = [];
		for (const page of concepts) {
			for (const link of WikiLink.extract(page.body)) {
				if (link.image === true || WikiLink.isInternal(link.target) === false) {
					continue;
				}
				const pathPart = link.target.split('#')[0];
				if (pathPart.length === 0) {
					continue;
				}
				const toId = WikiLink.resolve(page.id, link.target);
				if (toId === null) {
					continue;
				}
				edges.push({ from: page.id, target: link.target, toId, broken: ids.has(toId) === false });
			}
		}
		return edges;
	}

	private static referencedIds(concepts: LoadedPage[], graph: LinkGraph): Set<string> {
		const referenced = new Set<string>();
		for (const page of concepts) {
			for (const edge of graph.outbound(page.id)) {
				if (edge.broken === false && edge.toId !== page.id) {
					referenced.add(edge.toId);
				}
			}
			for (const ref of Health.stringArray(page.data['sources'])) {
				referenced.add(ref);
			}
			const superseded = page.data['superseded_by'];
			if (typeof superseded === 'string') {
				referenced.add(superseded);
			}
		}
		return referenced;
	}

	private static hasSummary(sourceId: string, concepts: LoadedPage[], graph: LinkGraph): boolean {
		for (const page of concepts) {
			if (page.data['type'] !== 'Source Summary') {
				continue;
			}
			if (Health.stringArray(page.data['sources']).includes(sourceId) === true) {
				return true;
			}
			if (graph.outbound(page.id).some((edge) => edge.toId === sourceId) === true) {
				return true;
			}
		}
		return false;
	}

	private static duplicateTitles(concepts: LoadedPage[]): Array<{ title: string; ids: string[] }> {
		const byTitle = new Map<string, { title: string; ids: string[] }>();
		for (const page of concepts) {
			const title = page.data['title'];
			if (typeof title !== 'string' || title.trim().length === 0) {
				continue;
			}
			const key = title.trim().toLowerCase();
			const group = byTitle.get(key) ?? { title: title.trim(), ids: [] };
			group.ids.push(page.id);
			byTitle.set(key, group);
		}
		return [...byTitle.values()].filter((group) => group.ids.length > 1);
	}

	private static dirsMissingIndex(bundle: Bundle): string[] {
		const dirsWithPages = new Set<string>();
		for (const page of bundle.concepts()) {
			const dir = posix.dirname(page.relPath);
			dirsWithPages.add(dir === '.' ? '' : dir);
		}
		const dirsWithIndex = new Set<string>();
		for (const page of bundle.all()) {
			if (page.kind === 'reserved' && posix.basename(page.relPath) === 'index.md') {
				const dir = posix.dirname(page.relPath);
				dirsWithIndex.add(dir === '.' ? '' : dir);
			}
		}
		return [...dirsWithPages].filter((dir) => dirsWithIndex.has(dir) === false).sort();
	}

	private static newestTimestamp(sources: string[], timestampById: Map<string, string>): string | null {
		let newest: string | null = null;
		for (const id of sources) {
			const ts = timestampById.get(id);
			if (ts === undefined) {
				continue;
			}
			if (newest === null || Date.parse(ts) > Date.parse(newest)) {
				newest = ts;
			}
		}
		return newest;
	}

	private static countBy(pages: LoadedPage[], key: (page: LoadedPage) => string): Array<{ name: string; count: number }> {
		const counts = new Map<string, number>();
		for (const page of pages) {
			const value = key(page);
			counts.set(value, (counts.get(value) ?? 0) + 1);
		}
		return [...counts.entries()]
			.map(([name, count]) => ({ name, count }))
			.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
	}

	private static lastLogDate(bundle: Bundle): string | null {
		const log = bundle.all().find((page) => page.relPath === 'wiki/log.md');
		if (log === undefined) {
			return null;
		}
		for (const line of log.body.split('\n')) {
			const match = line.match(LOG_DATE_RE);
			if (match !== null) {
				return match[1];
			}
		}
		return null;
	}

	private static stringArray(value: unknown): string[] {
		if (Array.isArray(value) === false) {
			return [];
		}
		return (value as unknown[]).filter((item): item is string => typeof item === 'string');
	}
}
