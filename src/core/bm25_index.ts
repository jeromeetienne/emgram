import { Tokenizer } from './tokenizer.js';

export type SearchDoc = {
	id: string;
	tokens: string[];
};

export type SearchHit = {
	id: string;
	score: number;
};

type Doc = {
	id: string;
	length: number;
	tf: Map<string, number>;
};

const K1 = 1.5;
const B = 0.75;

export class Bm25Index {
	private readonly docs: Doc[];
	private readonly df = new Map<string, number>();
	private readonly avgdl: number;

	constructor(input: SearchDoc[]) {
		this.docs = input.map((doc) => {
			const tf = new Map<string, number>();
			for (const token of doc.tokens) {
				tf.set(token, (tf.get(token) ?? 0) + 1);
			}
			return { id: doc.id, length: doc.tokens.length, tf };
		});
		for (const doc of this.docs) {
			for (const term of doc.tf.keys()) {
				this.df.set(term, (this.df.get(term) ?? 0) + 1);
			}
		}
		const total = this.docs.reduce((sum, doc) => sum + doc.length, 0);
		this.avgdl = this.docs.length > 0 ? total / this.docs.length : 0;
	}

	termCount(): number {
		return this.df.size;
	}

	rank(query: string): SearchHit[] {
		const queryTerms = [...new Set(Tokenizer.tokenize(query))];
		const hits: SearchHit[] = [];
		for (const doc of this.docs) {
			let score = 0;
			for (const term of queryTerms) {
				const tf = doc.tf.get(term);
				if (tf === undefined) {
					continue;
				}
				const df = this.df.get(term) ?? 0;
				const idf = Math.log(1 + (this.docs.length - df + 0.5) / (df + 0.5));
				const norm = doc.length / (this.avgdl > 0 ? this.avgdl : 1);
				const denom = tf + K1 * (1 - B + B * norm);
				score += idf * ((tf * (K1 + 1)) / denom);
			}
			if (score > 0) {
				hits.push({ id: doc.id, score });
			}
		}
		hits.sort((a, b) => b.score - a.score);
		return hits;
	}
}
