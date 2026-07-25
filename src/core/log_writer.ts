import { WikiLink } from './wiki_link.js';

export type LogEntry = {
	verb: string;
	message: string;
	date: string;
	refs: string[];
};

type LogSection = {
	date: string;
	bullets: string[];
};

const TITLE = '# Log';
const DATE_HEADING_RE = /^##\s+(.+?)\s*$/;

export class LogWriter {
	/**
	 * Render one entry. `logId` is the id of the log page itself (for example
	 * `wiki/log`), so that referenced page ids become links relative to it.
	 */
	static bullet(entry: LogEntry, logId: string): string {
		const base = `- **${entry.verb}**: ${entry.message}`;
		if (entry.refs.length === 0) {
			return base;
		}
		const links = entry.refs.map((ref) => `[${ref}](${WikiLink.toRelative(logId, ref)})`).join(', ');
		return `${base} — ${links}`;
	}

	static append(current: string, entry: LogEntry, logId: string): string {
		const sections = LogWriter.parse(current);
		const bullet = LogWriter.bullet(entry, logId);
		const existing = sections.find((section) => section.date === entry.date);
		if (existing !== undefined) {
			existing.bullets.unshift(bullet);
		} else {
			sections.unshift({ date: entry.date, bullets: [bullet] });
		}
		return LogWriter.render(sections);
	}

	private static parse(current: string): LogSection[] {
		const sections: LogSection[] = [];
		let active: LogSection | null = null;
		for (const line of current.split('\n')) {
			const match = line.match(DATE_HEADING_RE);
			if (match !== null) {
				active = { date: match[1], bullets: [] };
				sections.push(active);
				continue;
			}
			if (active !== null && line.startsWith('- ') === true) {
				active.bullets.push(line);
			}
		}
		return sections;
	}

	private static render(sections: LogSection[]): string {
		const blocks = sections.map((section) => `## ${section.date}\n\n${section.bullets.join('\n')}`);
		return `${TITLE}\n\n${blocks.join('\n\n')}\n`;
	}
}
