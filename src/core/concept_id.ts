import { posix } from 'node:path';

export class ConceptId {
	static fromPath(relPath: string): string {
		const normalized = relPath.split('\\').join('/');
		if (normalized.endsWith('.md') === true) {
			return normalized.slice(0, -3);
		}
		return normalized;
	}

	static toPath(id: string): string {
		return `${id}.md`;
	}

	static dir(id: string): string {
		const directory = posix.dirname(id);
		if (directory === '.') {
			return '';
		}
		return directory;
	}

	static base(id: string): string {
		return posix.basename(id);
	}
}
