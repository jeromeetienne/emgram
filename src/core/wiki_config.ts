import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { WikiConfigSchema, type TypeDef, type WikiConfig as WikiConfigData } from './okf_schemas.js';

export class WikiConfig {
	readonly data: WikiConfigData;

	constructor(data: WikiConfigData) {
		this.data = data;
	}

	static async load(root: string): Promise<WikiConfig | null> {
		const path = join(root, '.engram_prout', 'config.json');
		let text: string;
		try {
			text = await readFile(path, 'utf8');
		} catch {
			return null;
		}
		const parsed = WikiConfigSchema.parse(JSON.parse(text));
		return new WikiConfig(parsed);
	}

	typeNames(): string[] {
		return this.data.types.map((type) => type.name);
	}

	typeDef(name: string): TypeDef | undefined {
		return this.data.types.find((type) => type.name === name);
	}

	dirForType(name: string): string | undefined {
		return this.typeDef(name)?.dir;
	}
}
