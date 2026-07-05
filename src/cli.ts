#!/usr/bin/env node
import { Command } from 'commander';
import { Init } from './commands/init.js';
import { Validate } from './commands/validate.js';
import { Fmt } from './commands/fmt.js';
import { IndexCmd } from './commands/index_cmd.js';
import { LogCmd } from './commands/log_cmd.js';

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

await program.parseAsync(process.argv);
