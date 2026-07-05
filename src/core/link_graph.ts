export type LinkEdge = {
	from: string;
	target: string;
	toId: string;
	broken: boolean;
};

export class LinkGraph {
	private readonly edges: LinkEdge[];

	constructor(edges: LinkEdge[]) {
		this.edges = edges;
	}

	outbound(id: string): LinkEdge[] {
		return this.edges.filter((edge) => edge.from === id);
	}

	inbound(id: string): string[] {
		const sources = this.edges
			.filter((edge) => edge.toId === id && edge.broken === false)
			.map((edge) => edge.from);
		return [...new Set(sources)];
	}

	brokenFrom(id: string): LinkEdge[] {
		return this.edges.filter((edge) => edge.from === id && edge.broken === true);
	}

	allBroken(): LinkEdge[] {
		return this.edges.filter((edge) => edge.broken === true);
	}
}
