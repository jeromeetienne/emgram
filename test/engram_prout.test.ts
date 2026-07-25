import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Bundle, ConceptId, FmtCommand, Health, IndexCommand, InitCommand, LogCommand, LogWriter, MoveCommand, NewCommand, OkfParser, Slug, ValidateCommand, WikiIndex, WikiLink } from '../src/index.js';

async function loadBundle(dir: string): Promise<Bundle> {
	const bundle = new Bundle(dir);
	await bundle.load();
	return bundle;
}

async function exists(path: string): Promise<boolean> {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

const GOLDEN = 'test/golden-wiki';
const ISO = '2026-07-05T00:00:00Z';

async function tempWiki(): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), 'engram_prout-'));
	await InitCommand.run(dir, { force: true, git: false });
	return dir;
}

test('OkfParser round-trips and preserves unknown keys', () => {
	const text = '---\ntype: Concept\ncustom_key: kept\n---\n\nBody.\n';
	const parsed = OkfParser.parse(text);
	assert.equal(parsed.data['type'], 'Concept');
	assert.equal(parsed.data['custom_key'], 'kept');
	const reparsed = OkfParser.parse(OkfParser.serialize(parsed.data, parsed.body));
	assert.equal(reparsed.data['custom_key'], 'kept');
	assert.equal(reparsed.data['type'], 'Concept');
});

test('OkfParser treats a file without frontmatter as empty data', () => {
	const parsed = OkfParser.parse('# just a heading\n');
	assert.deepEqual(parsed.data, {});
	assert.equal(parsed.body, '# just a heading\n');
});

test('Slug.fromTitle produces snake_case', () => {
	assert.equal(Slug.fromTitle('LLM Wiki'), 'llm_wiki');
	assert.equal(Slug.fromTitle('Andrej Karpathy!'), 'andrej_karpathy');
	assert.equal(Slug.fromTitle('  Héllo, World  '), 'hello_world');
	assert.equal(Slug.unique('llm_wiki', new Set(['llm_wiki'])), 'llm_wiki_2');
});

test('WikiLink relative and absolute detection', () => {
	assert.equal(WikiLink.isAbsolute('/entities/x.md'), true);
	assert.equal(WikiLink.isAbsolute('../entities/x.md'), false);
	assert.equal(WikiLink.isInternal('https://example.com'), false);
	assert.equal(WikiLink.isInternal('../a/b.md'), true);
	assert.equal(WikiLink.toRelative('summaries/s', 'concepts/llm_wiki'), '../concepts/llm_wiki.md');
	assert.equal(WikiLink.toRelative('concepts/a', 'concepts/b'), './b.md');
});

test('ConceptId path and id conversions', () => {
	assert.equal(ConceptId.fromPath('entities/x.md'), 'entities/x');
	assert.equal(ConceptId.toPath('entities/x'), 'entities/x.md');
	assert.equal(ConceptId.dir('entities/x'), 'entities');
	assert.equal(ConceptId.base('entities/x'), 'x');
});

test('validate passes on the golden wiki (strict, no warnings)', async () => {
	assert.equal(await ValidateCommand.run(GOLDEN, { json: true, strict: true }), 0);
});

test('validate fails a page missing type', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'wiki', 'concepts', 'bad.md'), '---\ntitle: no type here\n---\n\nx\n', 'utf8');
	const code = await ValidateCommand.run(dir, { json: true, strict: false });
	await rm(dir, { recursive: true, force: true });
	assert.equal(code, 1);
});

test('init then validate is clean', async () => {
	const dir = await tempWiki();
	const code = await ValidateCommand.run(dir, { json: true, strict: true });
	await rm(dir, { recursive: true, force: true });
	assert.equal(code, 0);
});

test('fmt is idempotent on the golden wiki', async () => {
	assert.equal(await FmtCommand.run(GOLDEN, { check: true }), 0);
});

test('fmt rewrites an absolute link to relative and is then clean', async () => {
	const dir = await tempWiki();
	const page = join(dir, 'wiki', 'concepts', 'a.md');
	await writeFile(page, `---\ntype: Concept\ntitle: A\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nSee [B](/wiki/concepts/b.md).\n`, 'utf8');
	await FmtCommand.run(dir, { check: false });
	const check = await FmtCommand.run(dir, { check: true });
	const content = await readFile(page, 'utf8');
	await rm(dir, { recursive: true, force: true });
	assert.equal(check, 0);
	assert.match(content, /\(\.\/b\.md\)/);
	assert.doesNotMatch(content, /\(\/concepts\/b\.md\)/);
});

test('fmt never rewrites a Source page body', async () => {
	const dir = await tempWiki();
	const page = join(dir, 'sources', '2026-07-05_x.md');
	const original = `---\ntype: Source\nresource: https://example.com\ntimestamp: ${ISO}\n---\n\nSee [B](/wiki/concepts/b.md).\n`;
	await writeFile(page, original, 'utf8');
	await FmtCommand.run(dir, { check: false });
	const content = await readFile(page, 'utf8');
	await rm(dir, { recursive: true, force: true });
	assert.equal(content, original);
});

test('index --check is clean on the golden wiki', async () => {
	assert.equal(await IndexCommand.run(GOLDEN, { check: true }), 0);
});

test('index --check is clean on a brand-new wiki', async () => {
	const dir = await tempWiki();
	const code = await IndexCommand.run(dir, { check: true });
	await rm(dir, { recursive: true, force: true });
	assert.equal(code, 0);
});

test('a brand-new wiki carries the same template files as the golden wiki', async () => {
	const dir = await tempWiki();
	const freshConfig = JSON.parse(await readFile(join(dir, '.engram_prout', 'config.json'), 'utf8')) as Record<string, unknown>;
	const goldenConfig = JSON.parse(await readFile(join(GOLDEN, '.engram_prout', 'config.json'), 'utf8')) as Record<string, unknown>;
	const freshClaudeMd = await readFile(join(dir, 'CLAUDE.md'), 'utf8');
	const goldenClaudeMd = await readFile(join(GOLDEN, 'CLAUDE.md'), 'utf8');
	await rm(dir, { recursive: true, force: true });
	delete freshConfig['engram_prout_version'];
	delete goldenConfig['engram_prout_version'];
	assert.deepEqual(freshConfig, goldenConfig);
	assert.equal(freshClaudeMd, goldenClaudeMd);
});

test('index is idempotent and lists pages in the wiki catalog', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'wiki', 'concepts', 'a.md'), `---\ntype: Concept\ntitle: Alpha\ndescription: first\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nx\n`, 'utf8');
	await IndexCommand.run(dir, { check: false });
	const secondRun = await IndexCommand.run(dir, { check: true });
	const wikiIndex = await readFile(join(dir, 'wiki', 'index.md'), 'utf8');
	const conceptsIndex = await readFile(join(dir, 'wiki', 'concepts', 'index.md'), 'utf8');
	await rm(dir, { recursive: true, force: true });
	assert.equal(secondRun, 0);
	assert.match(wikiIndex, /\[concepts\/\]\(concepts\/index\.md\) - 1 page/);
	assert.match(conceptsIndex, /\[Alpha\]\(a\.md\) - first/);
});

test('LogWriter inserts newest-first under a date heading', () => {
	const start = '# Log\n\n## 2026-07-05\n\n- **InitCommand**: created the wiki.\n';
	const once = LogWriter.append(start, { verb: 'Ingest', message: 'added source', date: '2026-07-05', refs: ['wiki/concepts/llm_wiki'] }, 'wiki/log');
	assert.match(once, /- \*\*Ingest\*\*: added source — \[wiki\/concepts\/llm_wiki\]\(\.\/concepts\/llm_wiki\.md\)/);
	assert.ok(once.indexOf('**Ingest**') < once.indexOf('**InitCommand**'));
	const twice = LogWriter.append(once, { verb: 'LintCommand', message: 'health check', date: '2026-07-06', refs: [] }, 'wiki/log');
	assert.ok(twice.indexOf('## 2026-07-06') < twice.indexOf('## 2026-07-05'));
});

test('a log entry links to a file that really exists', async () => {
	const dir = await tempWiki();
	await NewCommand.run('Concept', 'widget_pattern', { path: dir, description: 'd' });
	await LogCommand.run('Ingest', 'added the article', { path: dir, refs: ['wiki/concepts/widget_pattern'] });
	const log = await readFile(join(dir, 'wiki', 'log.md'), 'utf8');
	const target = log.match(/\]\(([^)]+)\)/)?.[1] ?? '';
	const resolved = await exists(join(dir, 'wiki', target));
	await rm(dir, { recursive: true, force: true });
	assert.equal(target, './concepts/widget_pattern.md');
	assert.equal(resolved, true);
});

test('a log file round-trips through the parser (no frontmatter)', () => {
	let log = '# Log\n';
	log = LogWriter.append(log, { verb: 'InitCommand', message: 'created', date: '2026-07-05', refs: [] }, 'wiki/log');
	log = LogWriter.append(log, { verb: 'Ingest', message: 'src', date: '2026-07-05', refs: [] }, 'wiki/log');
	const parsed = OkfParser.parse(log);
	assert.deepEqual(parsed.data, {});
	assert.match(log, /^# Log\n/);
	assert.match(log, /## 2026-07-05/);
});

test('search ranks the expected page first', async () => {
	const index = await WikiIndex.open(GOLDEN, { rebuild: true });
	const results = index.search('andrej karpathy', 5);
	assert.equal(results[0]?.id, 'wiki/entities/andrej_karpathy');
});

test('whois resolves an alias to the entity', async () => {
	const index = await WikiIndex.open(GOLDEN, { rebuild: true });
	assert.deepEqual(index.whois('Karpathy').map((page) => page.id), ['wiki/entities/andrej_karpathy']);
});

test('inbound backlinks are computed from relative links', async () => {
	const index = await WikiIndex.open(GOLDEN, { rebuild: true });
	const inbound = index.inbound('wiki/concepts/llm_wiki');
	assert.ok(inbound.includes('wiki/entities/andrej_karpathy'));
	assert.ok(inbound.includes('wiki/summaries/karpathy_llm_wiki'));
});

test('links finds a broken link', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'wiki', 'concepts', 'a.md'), `---\ntype: Concept\ntitle: A\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nSee [x](../concepts/missing.md).\n`, 'utf8');
	const index = await WikiIndex.open(dir, { rebuild: true });
	const broken = index.brokenFrom('wiki/concepts/a');
	await rm(dir, { recursive: true, force: true });
	assert.equal(broken.length, 1);
	assert.equal(broken[0]?.toId, 'wiki/concepts/missing');
});

test('reindex writes a cache that the next open reuses', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'wiki', 'concepts', 'a.md'), `---\ntype: Concept\ntitle: Widgets\ndescription: about sprockets\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nbody\n`, 'utf8');
	const stats = await WikiIndex.reindex(dir);
	const index = await WikiIndex.open(dir, { rebuild: false });
	const results = index.search('sprockets', 5);
	await rm(dir, { recursive: true, force: true });
	assert.ok(stats.pages >= 1);
	assert.equal(results[0]?.id, 'wiki/concepts/a');
});

test('new creates a page and enforces type/dir and collision', async () => {
	const dir = await tempWiki();
	assert.equal(await NewCommand.run('Person', 'andrej_karpathy', { path: dir, title: 'Andrej Karpathy' }), 0);
	const content = await readFile(join(dir, 'wiki', 'entities', 'andrej_karpathy.md'), 'utf8');
	assert.match(content, /type: Person/);
	assert.match(content, /title: Andrej Karpathy/);
	assert.equal(await NewCommand.run('Person', 'wiki/concepts/x', { path: dir }), 1);
	assert.equal(await NewCommand.run('Person', 'andrej_karpathy', { path: dir }), 1);
	await rm(dir, { recursive: true, force: true });
});

test('move renames a page and fixes body links and frontmatter refs', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'wiki', 'concepts', 'a.md'), `---\ntype: Concept\ntitle: A\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nhi\n`, 'utf8');
	await writeFile(join(dir, 'wiki', 'concepts', 'b.md'), `---\ntype: Concept\ntitle: B\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\nsources:\n  - wiki/concepts/a\n---\n\nSee [A](a.md).\n`, 'utf8');
	const code = await MoveCommand.run('wiki/concepts/a', 'wiki/concepts/alpha', { path: dir, dryRun: false });
	const b = await readFile(join(dir, 'wiki', 'concepts', 'b.md'), 'utf8');
	const aGone = (await exists(join(dir, 'wiki', 'concepts', 'a.md'))) === false;
	const alphaThere = await exists(join(dir, 'wiki', 'concepts', 'alpha.md'));
	await rm(dir, { recursive: true, force: true });
	assert.equal(code, 0);
	assert.equal(aGone, true);
	assert.equal(alphaThere, true);
	assert.match(b, /\((?:\.\/)?alpha\.md\)/);
	assert.match(b, /- wiki\/concepts\/alpha/);
});

test('move keeps the page when only the letter case changes', async () => {
	const dir = await tempWiki();
	await NewCommand.run('Concept', 'foo', { path: dir, title: 'Foo', description: 'd' });
	const code = await MoveCommand.run('wiki/concepts/foo', 'wiki/concepts/Foo', { path: dir, dryRun: false });
	const entries = (await readdir(join(dir, 'wiki', 'concepts'))).sort();
	const content = await readFile(join(dir, 'wiki', 'concepts', 'Foo.md'), 'utf8');
	await rm(dir, { recursive: true, force: true });
	assert.equal(code, 0);
	assert.deepEqual(entries, ['Foo.md', 'index.md']);
	assert.match(content, /title: Foo/);
});

test('move refuses a target whose file already exists', async () => {
	const dir = await tempWiki();
	await NewCommand.run('Concept', 'a', { path: dir, title: 'A', description: 'd' });
	const target = join(dir, 'wiki', 'concepts', 'B.md');
	await writeFile(target, `---\ntype: Concept\ntitle: B\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nkeep me\n`, 'utf8');
	await MoveCommand.run('wiki/concepts/a', 'wiki/concepts/b', { path: dir, dryRun: false });
	const kept = await readFile(target, 'utf8');
	await rm(dir, { recursive: true, force: true });
	assert.match(kept, /keep me/);
});

test('new and move refuse an id that leaves the wiki folder', async () => {
	const dir = await tempWiki();
	await NewCommand.run('Concept', 'a', { path: dir, title: 'A', description: 'd' });
	const newCode = await NewCommand.run('Gizmo', '../../../escaped_page', { path: dir });
	const moveCode = await MoveCommand.run('wiki/concepts/a', '../../../escaped_move', { path: dir, dryRun: false });
	const escapedPage = await exists(join(dir, '..', '..', '..', 'escaped_page.md'));
	const escapedMove = await exists(join(dir, '..', '..', '..', 'escaped_move.md'));
	const stillThere = await exists(join(dir, 'wiki', 'concepts', 'a.md'));
	await rm(dir, { recursive: true, force: true });
	assert.equal(newCode, 1);
	assert.equal(moveCode, 1);
	assert.equal(escapedPage, false);
	assert.equal(escapedMove, false);
	assert.equal(stillThere, true);
});

test('move --dry-run writes nothing', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'wiki', 'concepts', 'a.md'), `---\ntype: Concept\ntitle: A\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nhi\n`, 'utf8');
	await MoveCommand.run('wiki/concepts/a', 'wiki/concepts/alpha', { path: dir, dryRun: true });
	const stillThere = await exists(join(dir, 'wiki', 'concepts', 'a.md'));
	await rm(dir, { recursive: true, force: true });
	assert.equal(stillThere, true);
});

test('lint is clean on the golden wiki', async () => {
	const signals = Health.analyze(await loadBundle(GOLDEN), new Set());
	assert.equal(signals.length, 0);
});

test('lint reports each seeded defect exactly once', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'wiki', 'concepts', 'a.md'), `---\ntype: Concept\ntitle: Alpha\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\nsources:\n  - sources/ghost\n---\n\nSee [x](../concepts/ghost.md).\n`, 'utf8');
	const signals = Health.analyze(await loadBundle(dir), new Set());
	await rm(dir, { recursive: true, force: true });
	const kinds = new Set(signals.map((signal) => signal.kind));
	assert.ok(kinds.has('broken-link'));
	assert.ok(kinds.has('dangling-source-ref'));
	const keys = signals.map((signal) => `${signal.kind}|${signal.id}|${signal.detail}`);
	assert.equal(new Set(keys).size, keys.length);
});

test('an end-to-end ingest leaves validate, index and lint consistent', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'sources', '2026-05-01_article.md'), `---\ntype: Source\nresource: https://example.com/article\ntimestamp: ${ISO}\n---\n\n# Article\n\nRaw captured markdown.\n`, 'utf8');
	await writeFile(join(dir, 'wiki', 'summaries', 'article.md'), `---\ntype: Source Summary\ntitle: Summary of the Article\ndescription: What the article says.\nresource: https://example.com/article\ntimestamp: ${ISO}\nupdated: ${ISO}\nsources:\n  - sources/2026-05-01_article\n---\n\n# Summary\n\nIt describes the [Widget Pattern](../concepts/widget_pattern.md).\n\n# Citations\n\n[1] [Article](../../sources/2026-05-01_article.md)\n`, 'utf8');
	await writeFile(join(dir, 'wiki', 'concepts', 'widget_pattern.md'), `---\ntype: Pattern\ntitle: Widget Pattern\ndescription: A way to arrange widgets.\ntimestamp: ${ISO}\nupdated: ${ISO}\nsources:\n  - sources/2026-05-01_article\n---\n\nThe widget pattern.\n\n# See also\n\n- [Summary of the Article](../summaries/article.md)\n`, 'utf8');

	await FmtCommand.run(dir, { check: false });
	await IndexCommand.run(dir, { check: false });
	const validateCode = await ValidateCommand.run(dir, { json: true, strict: true });
	const indexCheck = await IndexCommand.run(dir, { check: true });
	const signals = Health.analyze(await loadBundle(dir), new Set());
	const bad = signals.filter((signal) => ['broken-link', 'orphan', 'source-without-summary', 'dangling-source-ref', 'duplicate-title', 'missing-index'].includes(signal.kind));
	await LogCommand.run('Ingest', 'added the article', { path: dir, refs: ['wiki/summaries/article', 'wiki/concepts/widget_pattern'] });
	const log = await readFile(join(dir, 'wiki', 'log.md'), 'utf8');
	await rm(dir, { recursive: true, force: true });

	assert.equal(validateCode, 0);
	assert.equal(indexCheck, 0);
	assert.deepEqual(bad, []);
	assert.match(log, /## \d{4}-\d{2}-\d{2}/);
	assert.match(log, /\*\*Ingest\*\*: added the article/);
});
