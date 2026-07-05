const DIACRITICS_RE = new RegExp('[\\u0300-\\u036f]', 'g');
const NON_ALNUM_RE = /[^a-z0-9]+/g;

export class Slug {
	static fromTitle(title: string): string {
		const ascii = title.normalize('NFKD').replace(DIACRITICS_RE, '');
		const lowered = ascii.toLowerCase();
		const underscored = lowered.replace(NON_ALNUM_RE, '_');
		const trimmed = underscored.replace(/^_+/, '').replace(/_+$/, '');
		if (trimmed.length === 0) {
			return 'untitled';
		}
		return trimmed;
	}

	static unique(base: string, taken: ReadonlySet<string>): string {
		if (taken.has(base) === false) {
			return base;
		}
		let counter = 2;
		while (taken.has(`${base}_${counter}`) === true) {
			counter += 1;
		}
		return `${base}_${counter}`;
	}
}
