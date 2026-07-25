#!/usr/bin/env node
import { Command } from 'commander';
import { PkgVersion } from './core/pkg_version.js';
import { Reporter } from './core/reporter.js';
import { InitCommand } from './commands/init_command.js';
import { ValidateCommand } from './commands/validate_command.js';
import { FmtCommand } from './commands/fmt_command.js';
import { IndexCommand } from './commands/index_command.js';
import { LogCommand } from './commands/log_command.js';
import { SearchCommand } from './commands/search_command.js';
import { LsCommand } from './commands/ls_command.js';
import { LinksCommand } from './commands/links_command.js';
import { ShowCommand } from './commands/show_command.js';
import { WhoisCommand } from './commands/whois_command.js';
import { ReindexCommand } from './commands/reindex_command.js';
import { NewCommand } from './commands/new_command.js';
import { MoveCommand } from './commands/move_command.js';
import { LintCommand } from './commands/lint_command.js';
import { StatusCommand } from './commands/status_command.js';

const program = new Command();

program
	.name('engram_prout')
	.description('An LLM Wiki on the OKF format — deterministic bookkeeping for a wiki folder.')
	.version(PkgVersion.current());

program
	.command('init')
	.argument('[dir]', 'folder to create the wiki in', '.')
	.description('Create a new, empty wiki (just a folder).')
	.option('--force', 'overwrite an existing wiki', false)
	.option('--git', 'also run git init and write a .gitignore', false)
	.action(async (dir: string, options: { force: boolean; git: boolean }) => {
		process.exitCode = await InitCommand.run(dir, { force: options.force, git: options.git });
	});

program
	.command('validate')
	.argument('[path]', 'wiki folder to check', '.')
	.description('Check that the folder is a well-formed OKF wiki.')
	.option('--json', 'print the result as JSON', false)
	.option('--strict', 'treat warnings as failures', false)
	.action(async (path: string, options: { json: boolean; strict: boolean }) => {
		process.exitCode = await ValidateCommand.run(path, { json: options.json, strict: options.strict });
	});

program
	.command('fmt')
	.argument('[path]', 'wiki folder to format', '.')
	.description('Canonicalize page frontmatter and rewrite links to relative form.')
	.option('--check', 'report files that need formatting instead of writing', false)
	.action(async (path: string, options: { check: boolean }) => {
		process.exitCode = await FmtCommand.run(path, { check: options.check });
	});

program
	.command('index')
	.argument('[path]', 'wiki folder', '.')
	.description('Regenerate the index.md catalog files from page frontmatter.')
	.option('--check', 'report stale index files instead of writing', false)
	.action(async (path: string, options: { check: boolean }) => {
		process.exitCode = await IndexCommand.run(path, { check: options.check });
	});

program
	.command('log')
	.argument('<verb>', 'what happened, e.g. Ingest / Query / LintCommand')
	.argument('<message>', 'one-line description')
	.description('Append a dated entry to log.md (newest first).')
	.option('--refs <ids...>', 'page ids to link from the entry', [])
	.option('--path <dir>', 'wiki folder', '.')
	.action(async (verb: string, message: string, options: { refs: string[]; path: string }) => {
		process.exitCode = await LogCommand.run(verb, message, { path: options.path, refs: options.refs });
	});

program
	.command('search')
	.argument('<query>', 'search terms')
	.argument('[path]', 'wiki folder', '.')
	.description('SearchCommand the pages (BM25 over title, description, tags, body).')
	.option('--limit <n>', 'maximum results', '10')
	.option('--json', 'print results as JSON', false)
	.action(async (query: string, path: string, options: { limit: string; json: boolean }) => {
		const limit = Number.parseInt(options.limit, 10);
		process.exitCode = await SearchCommand.run(query, path, { limit: Number.isNaN(limit) ? 10 : limit, json: options.json });
	});

program
	.command('ls')
	.argument('[path]', 'wiki folder', '.')
	.description('List pages, optionally filtered by type or tag.')
	.option('--type <type>', 'filter by concept type')
	.option('--tag <tag>', 'filter by tag')
	.option('--json', 'print as JSON', false)
	.action(async (path: string, options: { type?: string; tag?: string; json: boolean }) => {
		process.exitCode = await LsCommand.run(path, { type: options.type, tag: options.tag, json: options.json });
	});

program
	.command('links')
	.argument('<id>', 'page id, e.g. concepts/llm_wiki')
	.argument('[path]', 'wiki folder', '.')
	.description('ShowCommand a page\'s outbound, inbound, and broken links.')
	.option('--in', 'show only inbound links', false)
	.option('--out', 'show only outbound links', false)
	.option('--broken', 'show only broken links', false)
	.option('--json', 'print as JSON', false)
	.action(async (id: string, path: string, options: { in: boolean; out: boolean; broken: boolean; json: boolean }) => {
		process.exitCode = await LinksCommand.run(id, path, { in: options.in, out: options.out, broken: options.broken, json: options.json });
	});

program
	.command('show')
	.argument('<id>', 'page id')
	.argument('[path]', 'wiki folder', '.')
	.description('ShowCommand a page\'s frontmatter and links.')
	.option('--json', 'print as JSON', false)
	.action(async (id: string, path: string, options: { json: boolean }) => {
		process.exitCode = await ShowCommand.run(id, path, { json: options.json });
	});

program
	.command('whois')
	.argument('<name>', 'a name or alias')
	.argument('[path]', 'wiki folder', '.')
	.description('Resolve a name or alias to matching pages.')
	.option('--json', 'print as JSON', false)
	.action(async (name: string, path: string, options: { json: boolean }) => {
		process.exitCode = await WhoisCommand.run(name, path, { json: options.json });
	});

program
	.command('reindex')
	.argument('[path]', 'wiki folder', '.')
	.description('Rebuild the search and link cache under .engram_prout/cache.')
	.action(async (path: string) => {
		process.exitCode = await ReindexCommand.run(path);
	});

program
	.command('new')
	.argument('<type>', 'concept type, e.g. Concept, Person, Source Summary')
	.argument('<id>', 'page id or slug, e.g. concepts/llm_wiki or (with a known type) llm_wiki')
	.description('Create a new page from a type template.')
	.option('--path <dir>', 'wiki folder', '.')
	.option('--title <title>', 'page title')
	.option('--description <text>', 'one-line description')
	.option('--tags <list>', 'comma-separated tags')
	.option('--resource <uri>', 'canonical URI of the underlying asset')
	.option('--source <ids...>', 'source page ids this page draws on')
	.option('--status <status>', 'lifecycle status (default stub)')
	.action(async (type: string, id: string, options: { path: string; title?: string; description?: string; tags?: string; resource?: string; source?: string[]; status?: string }) => {
		const tags = options.tags === undefined ? undefined : options.tags.split(',').map((tag) => tag.trim()).filter((tag) => tag.length > 0);
		process.exitCode = await NewCommand.run(type, id, {
			path: options.path,
			title: options.title,
			description: options.description,
			tags,
			resource: options.resource,
			source: options.source,
			status: options.status,
		});
	});

program
	.command('move')
	.argument('<old-id>', 'current page id')
	.argument('<new-id>', 'new page id')
	.description('Rename a page and fix every link and reference to it.')
	.option('--path <dir>', 'wiki folder', '.')
	.option('--dry-run', 'preview the changes without writing', false)
	.action(async (oldId: string, newId: string, options: { path: string; dryRun: boolean }) => {
		process.exitCode = await MoveCommand.run(oldId, newId, { path: options.path, dryRun: options.dryRun });
	});

program
	.command('lint')
	.argument('[path]', 'wiki folder', '.')
	.description('Report mechanical health signals (broken links, orphans, stale pages, ...).')
	.option('--json', 'print as JSON', false)
	.option('--strict', 'exit non-zero if there is any signal at all', false)
	.action(async (path: string, options: { json: boolean; strict: boolean }) => {
		process.exitCode = await LintCommand.run(path, { json: options.json, strict: options.strict });
	});

program
	.command('status')
	.argument('[path]', 'wiki folder', '.')
	.description('ShowCommand a dashboard of the wiki.')
	.option('--json', 'print as JSON', false)
	.action(async (path: string, options: { json: boolean }) => {
		process.exitCode = await StatusCommand.run(path, { json: options.json });
	});

try {
	await program.parseAsync(process.argv);
} catch (cause) {
	Reporter.error(cause instanceof Error ? cause.message : String(cause));
	process.exitCode = 1;
}
