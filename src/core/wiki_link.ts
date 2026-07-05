import { posix } from 'node:path';
import { ConceptId } from './concept_id.js';

const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

export type ExtractedLink = {
	text: string;
	target: string;
	image: boolean;
	index: number;
};

export class WikiLink {
	static extract(body: string): ExtractedLink[] {
		const re = /(!?)\[([^\]]*)\]\(([^)]+)\)/g;
		const out: ExtractedLink[] = [];
		let match = re.exec(body);
		while (match !== null) {
			out.push({
				image: match[1] === '!',
				text: match[2],
				target: match[3].trim(),
				index: match.index,
			});
			match = re.exec(body);
		}
		return out;
	}

	static extractWikilinks(body: string): string[] {
		const re = /\[\[([^\]]+)\]\]/g;
		const out: string[] = [];
		let match = re.exec(body);
		while (match !== null) {
			out.push(match[1]);
			match = re.exec(body);
		}
		return out;
	}

	static isInternal(target: string): boolean {
		if (target.startsWith('#') === true) {
			return false;
		}
		return SCHEME_RE.test(target) === false;
	}

	static isAbsolute(target: string): boolean {
		return target.startsWith('/');
	}

	static toRelative(fromId: string, toId: string): string {
		const fromDir = posix.dirname(fromId);
		const rel = posix.relative(fromDir, `${toId}.md`);
		if (rel.startsWith('.') === true) {
			return rel;
		}
		return `./${rel}`;
	}

	static resolve(fromId: string, target: string): string | null {
		if (WikiLink.isInternal(target) === false) {
			return null;
		}
		const pathPart = target.split('#')[0];
		if (pathPart.length === 0) {
			return null;
		}
		if (WikiLink.isAbsolute(pathPart) === true) {
			return ConceptId.fromPath(pathPart.slice(1));
		}
		const joined = posix.join(posix.dirname(fromId), pathPart);
		return ConceptId.fromPath(joined);
	}
}
