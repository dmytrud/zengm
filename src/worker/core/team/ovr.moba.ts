import { POSITIONS } from "../../../common/constants.moba.ts";

// Average of the best lineup: the best player at each position (rated at that position), filling empty positions with whoever is left
export const ovr = (
	players: {
		ratings: {
			ovr: number;
			ovrs?: Record<string, number> | undefined;
			pos: string;
			[key: string]: unknown;
		};
	}[],
	{
		onlyPos,
		rating,
	}: {
		onlyPos?: string;
		rating?: string;
	},
) => {
	const valueAt = (p: (typeof players)[number], pos: string) => {
		if (rating !== undefined) {
			const val = p.ratings[rating];
			return typeof val === "number" ? val : 0;
		}
		return p.ratings.ovrs?.[pos] ?? p.ratings.ovr;
	};

	const positions = onlyPos !== undefined ? [onlyPos] : POSITIONS;
	const used = new Set<(typeof players)[number]>();
	let sum = 0;
	for (const pos of positions) {
		const candidates = players.filter((p) => !used.has(p));
		const natural = candidates.filter((p) => p.ratings.pos === pos);
		const list = natural.length > 0 ? natural : candidates;
		let best: (typeof players)[number] | undefined;
		for (const p of list) {
			if (!best || valueAt(p, pos) > valueAt(best, pos)) {
				best = p;
			}
		}
		if (best) {
			used.add(best);
			// Off role players are worse than their rating at that position shows, since they don't train for it
			sum += valueAt(best, pos) * (best.ratings.pos === pos ? 1 : 0.9);
		}
	}

	return sum / positions.length;
};
