import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export type ParsedPage = {
	data: Record<string, unknown>;
	body: string;
};

export class OkfParser {
	static split(text: string): { frontmatter: string | null; body: string } {
		if (text.startsWith('---') === false) {
			return { frontmatter: null, body: text };
		}
		const match = text.match(FRONTMATTER_RE);
		if (match === null) {
			return { frontmatter: null, body: text };
		}
		return { frontmatter: match[1], body: text.slice(match[0].length) };
	}

	static parse(text: string): ParsedPage {
		const { frontmatter, body } = OkfParser.split(text);
		if (frontmatter === null) {
			return { data: {}, body };
		}
		const data = parseYaml(frontmatter) as unknown;
		if (data === null || typeof data !== 'object' || Array.isArray(data) === true) {
			return { data: {}, body };
		}
		return { data: data as Record<string, unknown>, body };
	}

	static serialize(data: Record<string, unknown>, body: string): string {
		if (Object.keys(data).length === 0) {
			return body;
		}
		const yaml = stringifyYaml(data).trimEnd();
		const trimmedBody = body.replace(/^\r?\n+/, '');
		return `---\n${yaml}\n---\n\n${trimmedBody}`;
	}
}
