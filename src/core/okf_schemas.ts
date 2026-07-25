import { z } from 'zod';

export const StatusSchema = z.enum([
	'stub',
	'draft',
	'verified',
	'superseded',
	'deprecated',
]);

export const FrontmatterSchema = z
	.object({
		type: z.string().min(1),
		title: z.string().optional(),
		description: z.string().optional(),
		resource: z.string().optional(),
		tags: z.array(z.string()).optional(),
		timestamp: z.string().optional(),
		updated: z.string().optional(),
		sources: z.array(z.string()).optional(),
		aliases: z.array(z.string()).optional(),
		status: StatusSchema.optional(),
		superseded_by: z.string().optional(),
	})
	.passthrough();

export const TypeDefSchema = z.object({
	name: z.string(),
	dir: z.string(),
	conventionalSections: z.array(z.string()),
	resourceRequired: z.boolean(),
});

export const LinkPolicySchema = z.object({
	form: z.literal('relative'),
	allowWikilinks: z.boolean(),
});

export const SearchWeightsSchema = z.object({
	title: z.number(),
	description: z.number(),
	tags: z.number(),
	body: z.number(),
});

export const WikiConfigSchema = z.object({
	engram_prout_version: z.string(),
	types: z.array(TypeDefSchema),
	layers: z.record(z.string(), z.array(z.string())),
	searchWeights: SearchWeightsSchema,
	linkPolicy: LinkPolicySchema,
});

export type Status = z.infer<typeof StatusSchema>;
export type Frontmatter = z.infer<typeof FrontmatterSchema>;
export type TypeDef = z.infer<typeof TypeDefSchema>;
export type LinkPolicy = z.infer<typeof LinkPolicySchema>;
export type SearchWeights = z.infer<typeof SearchWeightsSchema>;
export type WikiConfig = z.infer<typeof WikiConfigSchema>;

export const RESERVED_FILENAMES = ['index.md', 'log.md'] as const;
export const SCHEMA_FILENAME = 'CLAUDE.md';
export const OKF_VERSION = '0.1';
