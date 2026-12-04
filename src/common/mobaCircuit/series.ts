import type { BracketStage, Series, Slot } from "./types.ts";

export const winsNeeded = (bestOf: number) => Math.floor(bestOf / 2) + 1;

export const makeSeries = (
	id: string,
	label: string,
	round: number,
	bestOf: number,
	tids: [number | null, number | null] = [null, null],
): Series => ({
	id,
	label,
	round,
	tids,
	bestOf,
	wins: [0, 0],
	done: false,
});

export const isPlayable = (series: Series) =>
	!series.done && series.tids[0] !== null && series.tids[1] !== null;

// Returns true if this map finished the series
export const recordMap = (series: Series, winnerTid: number): boolean => {
	const slot: Slot = series.tids[0] === winnerTid ? 0 : 1;
	series.wins[slot] += 1;

	const totalMaps = series.wins[0] + series.wins[1];
	const needed = winsNeeded(series.bestOf);
	if (series.wins[0] >= needed) {
		series.done = true;
		series.winner = 0;
	} else if (series.wins[1] >= needed) {
		series.done = true;
		series.winner = 1;
	} else if (series.bestOf % 2 === 0 && totalMaps >= series.bestOf) {
		// Draw, like 1-1 in a Bo2
		series.done = true;
		series.winner = undefined;
	}

	return series.done;
};

export const getWinnerTid = (series: Series) =>
	series.winner === undefined ? undefined : series.tids[series.winner];
export const getLoserTid = (series: Series) =>
	series.winner === undefined
		? undefined
		: series.tids[series.winner === 0 ? 1 : 0];

// Move winner and loser of a finished series to the series they play next
export const propagate = (allSeries: Series[], series: Series) => {
	const byId = new Map(allSeries.map((s) => [s.id, s]));
	const winnerTid = getWinnerTid(series);
	const loserTid = getLoserTid(series);
	if (series.winnerTo && winnerTid !== undefined && winnerTid !== null) {
		byId.get(series.winnerTo.series)!.tids[series.winnerTo.slot] = winnerTid;
	}
	if (series.loserTo && loserTid !== undefined && loserTid !== null) {
		byId.get(series.loserTo.series)!.tids[series.loserTo.slot] = loserTid;
	}
};

// Standard bracket seeding, so the top 2 seeds can only meet in the final. Returns seed indexes (0-based) in bracket order, for n a power of 2.
export const seedOrder = (n: number): number[] => {
	let order = [0];
	while (order.length < n) {
		const size = order.length * 2;
		const next: number[] = [];
		for (const seed of order) {
			next.push(seed, size - 1 - seed);
		}
		order = next;
	}
	return order;
};

const placeRange = (from: number, to: number) => {
	const suffix = (x: number) => {
		if (x % 100 >= 11 && x % 100 <= 13) {
			return `${x}th`;
		}
		if (x % 10 === 1) {
			return `${x}st`;
		}
		if (x % 10 === 2) {
			return `${x}nd`;
		}
		if (x % 10 === 3) {
			return `${x}rd`;
		}
		return `${x}th`;
	};
	return from === to ? suffix(from) : `${from}-${suffix(to)}`;
};
export { placeRange };

const roundName = (seriesInRound: number, prefix: string) => {
	if (seriesInRound === 1) {
		return `${prefix}final`;
	}
	if (seriesInRound === 2) {
		return `${prefix}semifinals`;
	}
	if (seriesInRound === 4) {
		return `${prefix}quarterfinals`;
	}
	return `${prefix}round of ${seriesInRound * 2}`;
};

const capitalize = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);

// tids are in seed order (best first). n must be a power of 2, at least 2.
export const makeSingleElim = (
	tids: number[],
	{
		bestOf,
		finalBestOf,
		idPrefix = "",
	}: { bestOf: number; finalBestOf: number; idPrefix?: string },
): BracketStage => {
	const n = tids.length;
	const numRounds = Math.log2(n);
	const order = seedOrder(n);
	const series: Series[] = [];

	for (let r = 1; r <= numRounds; r++) {
		const numSeries = n / 2 ** r;
		for (let i = 0; i < numSeries; i++) {
			const isFinal = r === numRounds;
			const s = makeSeries(
				`${idPrefix}SE-${r}-${i}`,
				capitalize(roundName(numSeries, "")),
				r,
				isFinal ? finalBestOf : bestOf,
			);
			if (r === 1) {
				s.tids = [tids[order[2 * i]!]!, tids[order[2 * i + 1]!]!];
			}
			if (isFinal) {
				s.winnerPlace = placeRange(1, 1);
				s.loserPlace = placeRange(2, 2);
			} else {
				s.winnerTo = {
					series: `${idPrefix}SE-${r + 1}-${Math.floor(i / 2)}`,
					slot: (i % 2) as Slot,
				};
				s.loserPlace = placeRange(numSeries + 1, numSeries * 2);
			}
			series.push(s);
		}
	}

	return {
		type: "singleElim",
		tids,
		series,
	};
};

// tids are in seed order (best first). n must be a power of 2, at least 4. No bracket reset in the grand final.
export const makeDoubleElim = (
	tids: number[],
	{
		bestOf,
		finalBestOf,
		lowerR1BestOf = bestOf,
		idPrefix = "",
	}: {
		bestOf: number;
		finalBestOf: number;
		lowerR1BestOf?: number;
		idPrefix?: string;
	},
): BracketStage => {
	const n = tids.length;
	const numRounds = Math.log2(n);
	const order = seedOrder(n);
	const series: Series[] = [];
	const ub = (r: number, i: number) => `${idPrefix}UB-${r}-${i}`;
	const lbId = (name: string, i: number) => `${idPrefix}LB-${name}-${i}`;

	// Upper bracket
	for (let r = 1; r <= numRounds; r++) {
		const numSeries = n / 2 ** r;
		for (let i = 0; i < numSeries; i++) {
			const s = makeSeries(
				ub(r, i),
				capitalize(roundName(numSeries, "upper bracket ")),
				r,
				bestOf,
			);
			if (r === 1) {
				s.tids = [tids[order[2 * i]!]!, tids[order[2 * i + 1]!]!];
			}
			if (r < numRounds) {
				s.winnerTo = {
					series: ub(r + 1, Math.floor(i / 2)),
					slot: (i % 2) as Slot,
				};
			} else {
				s.winnerTo = { series: `${idPrefix}GF`, slot: 0 };
			}
			series.push(s);
		}
	}

	// Lower bracket rounds, in the order teams get eliminated
	type LowerRound = { name: string; numSeries: number };
	const lowerRounds: LowerRound[] = [{ name: "1", numSeries: n / 4 }];
	for (let j = 2; j <= numRounds; j++) {
		lowerRounds.push({ name: `${j}a`, numSeries: n / 2 ** j });
		if (n / 2 ** j > 1) {
			lowerRounds.push({ name: `${j}b`, numSeries: n / 2 ** (j + 1) });
		}
	}

	let remaining = n;
	const lowerSeries: Series[][] = [];
	for (const [k, lowerRound] of lowerRounds.entries()) {
		const roundSeries: Series[] = [];
		for (let i = 0; i < lowerRound.numSeries; i++) {
			const isLowerFinal = k === lowerRounds.length - 1;
			const s = makeSeries(
				lbId(lowerRound.name, i),
				isLowerFinal ? "Lower bracket final" : `Lower bracket round ${k + 1}`,
				// Rounds in the lower bracket are shown after the upper bracket
				100 + k,
				k === 0 ? lowerR1BestOf : bestOf,
			);
			s.loserPlace = placeRange(
				remaining - lowerRound.numSeries + 1,
				remaining,
			);
			roundSeries.push(s);
		}
		remaining -= lowerRound.numSeries;
		lowerSeries.push(roundSeries);
	}

	// Link upper bracket losers into the lower bracket
	const byId = new Map(series.map((s) => [s.id, s]));
	// UB round 1 losers play each other in LB round 1
	for (let i = 0; i < n / 2; i++) {
		byId.get(ub(1, i))!.loserTo = {
			series: lbId("1", Math.floor(i / 2)),
			slot: (i % 2) as Slot,
		};
	}
	for (let j = 2; j <= numRounds; j++) {
		const numSeries = n / 2 ** j;
		for (let i = 0; i < numSeries; i++) {
			// Reverse order to avoid immediate rematches
			byId.get(ub(j, i))!.loserTo = {
				series: lbId(`${j}a`, numSeries - 1 - i),
				slot: 1,
			};
		}
	}

	// Link lower bracket winners forward
	for (const [k, roundSeries] of lowerSeries.entries()) {
		const nextRound = lowerRounds[k + 1];
		for (const [i, s] of roundSeries.entries()) {
			if (!nextRound) {
				s.winnerTo = { series: `${idPrefix}GF`, slot: 1 };
			} else if (nextRound.name.endsWith("a")) {
				// Same number of series, winner takes slot 0, UB loser takes slot 1
				s.winnerTo = { series: lbId(nextRound.name, i), slot: 0 };
			} else {
				s.winnerTo = {
					series: lbId(nextRound.name, Math.floor(i / 2)),
					slot: (i % 2) as Slot,
				};
			}
		}
	}

	const grandFinal = makeSeries(
		`${idPrefix}GF`,
		"Grand final",
		200,
		finalBestOf,
	);
	grandFinal.winnerPlace = placeRange(1, 1);
	grandFinal.loserPlace = placeRange(2, 2);

	return {
		type: "doubleElim",
		tids,
		series: [...series, ...lowerSeries.flat(), grandFinal],
	};
};

export const bracketDone = (bracket: BracketStage) =>
	bracket.series.every((s) => s.done);

export const bracketWinner = (bracket: BracketStage) => {
	const final = bracket.series.find((s) => s.winnerPlace !== undefined);
	return final ? getWinnerTid(final) : undefined;
};

// Places for every team in a finished bracket, best first
export const bracketPlacements = (bracket: BracketStage) => {
	const placements: { tid: number; place: string; rank: number }[] = [];
	for (const s of bracket.series) {
		if (!s.done) {
			continue;
		}
		const loser = getLoserTid(s);
		const winner = getWinnerTid(s);
		if (s.loserPlace && loser !== undefined && loser !== null) {
			placements.push({
				tid: loser,
				place: s.loserPlace,
				rank: Number.parseInt(s.loserPlace),
			});
		}
		if (s.winnerPlace && winner !== undefined && winner !== null) {
			placements.push({
				tid: winner,
				place: s.winnerPlace,
				rank: Number.parseInt(s.winnerPlace),
			});
		}
	}
	return placements.toSorted((a, b) => a.rank - b.rank);
};
