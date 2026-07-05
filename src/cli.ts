#!/usr/bin/env node
import { Command } from 'commander';
import { Init } from './commands/init.js';
import { Validate } from './commands/validate.js';
import { Fmt } from './commands/fmt.js';
import { IndexCmd } from './commands/index_cmd.js';
import { LogCmd } from './commands/log_cmd.js';
import { Search } from './commands/search.js';
import { Ls } from './commands/ls.js';
import { Links } from './commands/links.js';
import { Show } from './commands/show.js';
import { Whois } from './commands/whois.js';
import { Reindex } from './commands/reindex.js';

const program = new Command();

program
	.name('engram')
	.description('An LLM Wiki on the OKF format — deterministic bookkeeping for a wiki folder.')
	.version('0.1.0');

program
	.command('init')
	.argument('[dir]', 'folder to create the wiki in', '.')
	.description('Create a new, empty wiki (just a folder).')
	.option('--force', 'overwrite an existing wiki', false)
	.option('--git', 'also run git init and write a .gitignore', false)
	.action(async (dir: string, options: { force: boolean; git: boolean }) => {
		process.exitCode = await Init.run(dir, { force: options.force, git: options.git });
	});

program
	.command('validate')
	.argument('[path]', 'wiki folder to check', '.')
	.description('Check that the folder is a well-formed OKF wiki.')
	.option('--json', 'print the result as JSON', false)
	.option('--strict', 'treat warnings as failures', false)
	.action(async (path: string, options: { json: boolean; strict: boolean }) => {
		process.exitCode = await Validate.run(path, { json: options.json, strict: options.strict });
	});

program
	.command('fmt')
	.argument('[path]', 'wiki folder to format', '.')
	.description('Canonicalize page frontmatter and rewrite links to relative form.')
	.option('--check', 'report files that need formatting instead of writing', false)
	.action(async (path: string, options: { check: boolean }) => {
		process.exitCode = await Fmt.run(path, { check: options.check });
	});

program
	.command('index')
	.argument('[path]', 'wiki folder', '.')
	.description('Regenerate the index.md catalog files from page frontmatter.')
	.option('--check', 'report stale index files instead of writing', false)
	.action(async (path: string, options: { check: boolean }) => {
		process.exitCode = await IndexCmd.run(path, { check: options.check });
	});

program
	.command('log')
	.argument('<verb>', 'what happened, e.g. Ingest / Query / Lint')
	.argument('<message>', 'one-line description')
	.description('Append a dated entry to log.md (newest first).')
	.option('--refs <ids...>', 'page ids to link from the entry', [])
	.option('--path <dir>', 'wiki folder', '.')
	.action(async (verb: string, message: string, options: { refs: string[]; path: string }) => {
		process.exitCode = await LogCmd.run(verb, message, { path: options.path, refs: options.refs });
	});

program
	.command('search')
	.argument('<query>', 'search terms')
	.argument('[path]', 'wiki folder', '.')
	.description('Search the pages (BM25 over title, description, tags, body).')
	.option('--limit <n>', 'maximum results', '10')
	.option('--json', 'print results as JSON', false)
	.action(async (query: string, path: string, options: { limit: string; json: boolean }) => {
		const limit = Number.parseInt(options.limit, 10);
		process.exitCode = await Search.run(query, path, { limit: Number.isNaN(limit) ? 10 : limit, json: options.json });
	});

program
	.command('ls')
	.argument('[path]', 'wiki folder', '.')
	.description('List pages, optionally filtered by type or tag.')
	.option('--type <type>', 'filter by concept type')
	.option('--tag <tag>', 'filter by tag')
	.option('--json', 'print as JSON', false)
	.action(async (path: string, options: { type?: string; tag?: string; json: boolean }) => {
		process.exitCode = await Ls.run(path, { type: options.type, tag: options.tag, json: options.json });
	});

program
	.command('links')
	.argument('<id>', 'page id, e.g. concepts/llm_wiki')
	.argument('[path]', 'wiki folder', '.')
	.description('Show a page\'s outbound, inbound, and broken links.')
	.option('--in', 'show only inbound links', false)
	.option('--out', 'show only outbound links', false)
	.option('--broken', 'show only broken links', false)
	.option('--json', 'print as JSON', false)
	.action(async (id: string, path: string, options: { in: boolean; out: boolean; broken: boolean; json: boolean }) => {
		process.exitCode = await Links.run(id, path, { in: options.in, out: options.out, broken: options.broken, json: options.json });
	});

program
	.command('show')
	.argument('<id>', 'page id')
	.argument('[path]', 'wiki folder', '.')
	.description('Show a page\'s frontmatter and links.')
	.option('--json', 'print as JSON', false)
	.action(async (id: string, path: string, options: { json: boolean }) => {
		process.exitCode = await Show.run(id, path, { json: options.json });
	});

program
	.command('whois')
	.argument('<name>', 'a name or alias')
	.argument('[path]', 'wiki folder', '.')
	.description('Resolve a name or alias to matching pages.')
	.option('--json', 'print as JSON', false)
	.action(async (name: string, path: string, options: { json: boolean }) => {
		process.exitCode = await Whois.run(name, path, { json: options.json });
	});

program
	.command('reindex')
	.argument('[path]', 'wiki folder', '.')
	.description('Rebuild the search and link cache under .engram/cache.')
	.action(async (path: string) => {
		process.exitCode = await Reindex.run(path);
	});

await program.parseAsync(process.argv);
