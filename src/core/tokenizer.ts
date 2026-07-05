const STOPWORDS = new Set([
	'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'by',
	'for', 'with', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
	'it', 'its', 'this', 'that', 'these', 'those', 'from', 'into', 'about',
	'so', 'than', 'then', 'they', 'them', 'their', 'you', 'your', 'we', 'our',
	'has', 'have', 'had', 'do', 'does', 'did', 'not', 'no', 'can', 'will',
]);

const SPLIT_RE = /[^a-z0-9]+/;

export class Tokenizer {
	static tokenize(text: string): string[] {
		return text
			.toLowerCase()
			.split(SPLIT_RE)
			.filter((token) => token.length >= 2 && STOPWORDS.has(token) === false);
	}
}
