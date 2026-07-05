import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConceptId, Fmt, IndexCmd, Init, LogWriter, OkfParser, Slug, Validate, WikiIndex, WikiLink } from '../src/index.js';

const GOLDEN = 'test/golden-wiki';
const ISO = '2026-07-05T00:00:00Z';

async function tempWiki(): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), 'engram-'));
	await Init.run(dir, { force: true, git: false });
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
	assert.equal(await Validate.run(GOLDEN, { json: true, strict: true }), 0);
});

test('validate fails a page missing type', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'concepts', 'bad.md'), '---\ntitle: no type here\n---\n\nx\n', 'utf8');
	const code = await Validate.run(dir, { json: true, strict: false });
	await rm(dir, { recursive: true, force: true });
	assert.equal(code, 1);
});

test('init then validate is clean', async () => {
	const dir = await tempWiki();
	const code = await Validate.run(dir, { json: true, strict: true });
	await rm(dir, { recursive: true, force: true });
	assert.equal(code, 0);
});

test('fmt is idempotent on the golden wiki', async () => {
	assert.equal(await Fmt.run(GOLDEN, { check: true }), 0);
});

test('fmt rewrites an absolute link to relative and is then clean', async () => {
	const dir = await tempWiki();
	const page = join(dir, 'concepts', 'a.md');
	await writeFile(page, `---\ntype: Concept\ntitle: A\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nSee [B](/concepts/b.md).\n`, 'utf8');
	await Fmt.run(dir, { check: false });
	const check = await Fmt.run(dir, { check: true });
	const content = await readFile(page, 'utf8');
	await rm(dir, { recursive: true, force: true });
	assert.equal(check, 0);
	assert.match(content, /\(\.\/b\.md\)/);
	assert.doesNotMatch(content, /\(\/concepts\/b\.md\)/);
});

test('fmt never rewrites a Source page body', async () => {
	const dir = await tempWiki();
	const page = join(dir, 'sources', '2026-07-05_x.md');
	const original = `---\ntype: Source\nresource: https://example.com\ntimestamp: ${ISO}\n---\n\nSee [B](/concepts/b.md).\n`;
	await writeFile(page, original, 'utf8');
	await Fmt.run(dir, { check: false });
	const content = await readFile(page, 'utf8');
	await rm(dir, { recursive: true, force: true });
	assert.equal(content, original);
});

test('index --check is clean on the golden wiki', async () => {
	assert.equal(await IndexCmd.run(GOLDEN, { check: true }), 0);
});

test('index is idempotent and lists pages in the root catalog', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'concepts', 'a.md'), `---\ntype: Concept\ntitle: Alpha\ndescription: first\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nx\n`, 'utf8');
	await IndexCmd.run(dir, { check: false });
	const secondRun = await IndexCmd.run(dir, { check: true });
	const rootIndex = await readFile(join(dir, 'index.md'), 'utf8');
	const conceptsIndex = await readFile(join(dir, 'concepts', 'index.md'), 'utf8');
	await rm(dir, { recursive: true, force: true });
	assert.equal(secondRun, 0);
	assert.match(rootIndex, /\[concepts\/\]\(concepts\/index\.md\) - 1 page/);
	assert.match(conceptsIndex, /\[Alpha\]\(a\.md\) - first/);
});

test('LogWriter inserts newest-first under a date heading', () => {
	const start = '# Log\n\n## 2026-07-05\n\n- **Init**: created the wiki.\n';
	const once = LogWriter.append(start, { verb: 'Ingest', message: 'added source', date: '2026-07-05', refs: ['concepts/llm_wiki'] });
	assert.match(once, /- \*\*Ingest\*\*: added source — \[concepts\/llm_wiki\]\(concepts\/llm_wiki\.md\)/);
	assert.ok(once.indexOf('**Ingest**') < once.indexOf('**Init**'));
	const twice = LogWriter.append(once, { verb: 'Lint', message: 'health check', date: '2026-07-06', refs: [] });
	assert.ok(twice.indexOf('## 2026-07-06') < twice.indexOf('## 2026-07-05'));
});

test('a log file round-trips through the parser (no frontmatter)', () => {
	let log = '# Log\n';
	log = LogWriter.append(log, { verb: 'Init', message: 'created', date: '2026-07-05', refs: [] });
	log = LogWriter.append(log, { verb: 'Ingest', message: 'src', date: '2026-07-05', refs: [] });
	const parsed = OkfParser.parse(log);
	assert.deepEqual(parsed.data, {});
	assert.match(log, /^# Log\n/);
	assert.match(log, /## 2026-07-05/);
});

test('search ranks the expected page first', async () => {
	const index = await WikiIndex.open(GOLDEN, { rebuild: true });
	const results = index.search('andrej karpathy', 5);
	assert.equal(results[0]?.id, 'entities/andrej_karpathy');
});

test('whois resolves an alias to the entity', async () => {
	const index = await WikiIndex.open(GOLDEN, { rebuild: true });
	assert.deepEqual(index.whois('Karpathy').map((page) => page.id), ['entities/andrej_karpathy']);
});

test('inbound backlinks are computed from relative links', async () => {
	const index = await WikiIndex.open(GOLDEN, { rebuild: true });
	const inbound = index.inbound('concepts/llm_wiki');
	assert.ok(inbound.includes('entities/andrej_karpathy'));
	assert.ok(inbound.includes('summaries/karpathy_llm_wiki'));
});

test('links finds a broken link', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'concepts', 'a.md'), `---\ntype: Concept\ntitle: A\ndescription: d\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nSee [x](../concepts/missing.md).\n`, 'utf8');
	const index = await WikiIndex.open(dir, { rebuild: true });
	const broken = index.brokenFrom('concepts/a');
	await rm(dir, { recursive: true, force: true });
	assert.equal(broken.length, 1);
	assert.equal(broken[0]?.toId, 'concepts/missing');
});

test('reindex writes a cache that the next open reuses', async () => {
	const dir = await tempWiki();
	await writeFile(join(dir, 'concepts', 'a.md'), `---\ntype: Concept\ntitle: Widgets\ndescription: about sprockets\ntimestamp: ${ISO}\nupdated: ${ISO}\n---\n\nbody\n`, 'utf8');
	const stats = await WikiIndex.reindex(dir);
	const index = await WikiIndex.open(dir, { rebuild: false });
	const results = index.search('sprockets', 5);
	await rm(dir, { recursive: true, force: true });
	assert.ok(stats.pages >= 1);
	assert.equal(results[0]?.id, 'concepts/a');
});
