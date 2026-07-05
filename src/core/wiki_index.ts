import { Bundle, type LoadedPage } from './bundle.js';
import { Cache, type IndexModel, type ModelPage } from './cache.js';
import { Bm25Index, type SearchDoc } from './bm25_index.js';
import { LinkGraph, type LinkEdge } from './link_graph.js';
import { WikiConfig } from './wiki_config.js';
import { WikiLink } from './wiki_link.js';
import { Tokenizer } from './tokenizer.js';
import type { SearchWeights } from './okf_schemas.js';

const DEFAULT_WEIGHTS: SearchWeights = { title: 3, description: 2, tags: 2, body: 1 };
const MODEL_VERSION = 1;

export type SearchResult = {
	id: string;
	score: number;
	page: ModelPage;
};

export type ReindexStats = {
	pages: number;
	terms: number;
};

export class WikiIndex {
	readonly pages: ModelPage[];
	private readonly bm25: Bm25Index;
	private readonly graph: LinkGraph;
	private readonly byId: Map<string, ModelPage>;

	constructor(model: IndexModel) {
		this.pages = model.pages;
		this.byId = new Map(model.pages.map((page) => [page.id, page]));
		const ids = new Set(model.pages.map((page) => page.id));
		const docs: SearchDoc[] = model.pages
			.filter((page) => page.kind === 'concept')
			.map((page) => ({ id: page.id, tokens: page.tokens }));
		this.bm25 = new Bm25Index(docs);
		const edges: LinkEdge[] = [];
		for (const page of model.pages) {
			for (const edge of page.edges) {
				edges.push({ from: page.id, target: edge.target, toId: edge.toId, broken: ids.has(edge.toId) === false });
			}
		}
		this.graph = new LinkGraph(edges);
	}

	search(query: string, limit: number): SearchResult[] {
		const hits = this.bm25.rank(query);
		const results: SearchResult[] = [];
		for (const hit of hits) {
			const page = this.byId.get(hit.id);
			if (page !== undefined) {
				results.push({ id: hit.id, score: hit.score, page });
			}
			if (results.length >= limit) {
				break;
			}
		}
		return results;
	}

	concepts(): ModelPage[] {
		return this.pages.filter((page) => page.kind === 'concept');
	}

	list(filter: { type?: string; tag?: string }): ModelPage[] {
		return this.concepts().filter((page) => {
			if (filter.type !== undefined && page.type.toLowerCase() !== filter.type.toLowerCase()) {
				return false;
			}
			if (filter.tag !== undefined && page.tags.map((tag) => tag.toLowerCase()).includes(filter.tag.toLowerCase()) === false) {
				return false;
			}
			return true;
		});
	}

	whois(name: string): ModelPage[] {
		const target = name.trim().toLowerCase();
		return this.concepts().filter((page) => {
			if (page.title.trim().toLowerCase() === target) {
				return true;
			}
			return page.aliases.map((alias) => alias.trim().toLowerCase()).includes(target);
		});
	}

	get(id: string): ModelPage | undefined {
		return this.byId.get(id);
	}

	outbound(id: string): LinkEdge[] {
		return this.graph.outbound(id);
	}

	inbound(id: string): string[] {
		return this.graph.inbound(id);
	}

	brokenFrom(id: string): LinkEdge[] {
		return this.graph.brokenFrom(id);
	}

	allBroken(): LinkEdge[] {
		return this.graph.allBroken();
	}

	termCount(): number {
		return this.bm25.termCount();
	}

	static async open(root: string, options: { rebuild: boolean }): Promise<WikiIndex> {
		const signature = await Cache.signature(root);
		if (options.rebuild === false) {
			const cached = await Cache.load(root);
			if (cached !== null && cached.signature === signature && cached.version === MODEL_VERSION) {
				return new WikiIndex(cached);
			}
		}
		const bundle = new Bundle(root);
		await bundle.load();
		const weights = await WikiIndex.loadWeights(root);
		const model: IndexModel = {
			version: MODEL_VERSION,
			signature,
			pages: bundle.all().map((page) => WikiIndex.toModelPage(page, weights)),
		};
		await Cache.save(root, model);
		return new WikiIndex(model);
	}

	static async reindex(root: string): Promise<ReindexStats> {
		const index = await WikiIndex.open(root, { rebuild: true });
		return { pages: index.concepts().length, terms: index.termCount() };
	}

	private static async loadWeights(root: string): Promise<SearchWeights> {
		try {
			const config = await WikiConfig.load(root);
			if (config !== null) {
				return config.data.searchWeights;
			}
		} catch {
			return DEFAULT_WEIGHTS;
		}
		return DEFAULT_WEIGHTS;
	}

	private static toModelPage(page: LoadedPage, weights: SearchWeights): ModelPage {
		const isConcept = page.kind === 'concept' && page.error === null;
		const asString = (key: string): string => (typeof page.data[key] === 'string' ? (page.data[key] as string) : '');
		const asStringArray = (key: string): string[] => {
			const value = page.data[key];
			if (Array.isArray(value) === false) {
				return [];
			}
			return (value as unknown[]).filter((item): item is string => typeof item === 'string');
		};
		const title = asString('title');
		const description = asString('description');
		const tags = asStringArray('tags');
		return {
			id: page.id,
			relPath: page.relPath,
			kind: page.kind,
			type: asString('type'),
			title,
			description,
			tags,
			aliases: asStringArray('aliases'),
			tokens: isConcept === true ? WikiIndex.buildTokens(title, description, tags, page.body, weights) : [],
			edges: isConcept === true ? WikiIndex.extractEdges(page.id, page.body) : [],
		};
	}

	private static buildTokens(title: string, description: string, tags: string[], body: string, weights: SearchWeights): string[] {
		const tokens: string[] = [];
		const push = (text: string, weight: number): void => {
			const rounded = Math.max(0, Math.round(weight));
			if (rounded === 0 || text.length === 0) {
				return;
			}
			const part = Tokenizer.tokenize(text);
			for (let i = 0; i < rounded; i += 1) {
				tokens.push(...part);
			}
		};
		push(title, weights.title);
		push(description, weights.description);
		push(tags.join(' '), weights.tags);
		push(body, weights.body);
		return tokens;
	}

	private static extractEdges(id: string, body: string): Array<{ target: string; toId: string }> {
		const edges: Array<{ target: string; toId: string }> = [];
		for (const link of WikiLink.extract(body)) {
			if (link.image === true || WikiLink.isInternal(link.target) === false) {
				continue;
			}
			const pathPart = link.target.split('#')[0];
			if (pathPart.length === 0) {
				continue;
			}
			const toId = WikiLink.resolve(id, link.target);
			if (toId === null) {
				continue;
			}
			edges.push({ target: link.target, toId });
		}
		return edges;
	}
}
