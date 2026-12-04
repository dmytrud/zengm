import { shuffle } from "../random.ts";
import { getLoserTid, getWinnerTid, makeSeries, winsNeeded } from "./series.ts";
import type { GslStage, RoundRobinStage, Series, SwissStage } from "./types.ts";

const GROUP_NAMES = "ABCDEFGH";

// Snake draft teams (in seed order) into groups, so every group gets a mix of strong and weak teams
export const snake = (tids: number[], numGroups: number) => {
	const groups: number[][] = Array.from({ length: numGroups }, () => []);
	for (const [i, tid] of tids.entries()) {
		const row = Math.floor(i / numGroups);
		const col = i % numGroups;
		groups[row % 2 === 0 ? col : numGroups - 1 - col]!.push(tid);
	}
	return groups;
};

export const makeRoundRobin = (
	tids: number[],
	{
		numGroups,
		advancePerGroup,
		bestOf,
	}: { numGroups: number; advancePerGroup: number; bestOf: number },
): RoundRobinStage => {
	return {
		type: "roundRobin",
		advancePerGroup,
		groups: snake(tids, numGroups).map((groupTids, g) => {
			const name = GROUP_NAMES[g]!;
			const series: Series[] = [];
			// Circle method, so every round each team plays at most once
			const list: (number | null)[] = [...groupTids];
			if (list.length % 2 === 1) {
				list.push(null);
			}
			const numRounds = list.length - 1;
			for (let r = 0; r < numRounds; r++) {
				for (let i = 0; i < list.length / 2; i++) {
					const a = list[i];
					const b = list[list.length - 1 - i];
					if (a !== null && a !== undefined && b !== null && b !== undefined) {
						series.push(
							makeSeries(`G${name}-${r}-${i}`, `Group ${name}`, r + 1, bestOf, [
								a,
								b,
							]),
						);
					}
				}
				// Rotate all but the first
				list.splice(1, 0, list.pop()!);
			}
			return { name, tids: groupTids, series };
		}),
	};
};

export type GroupTableRow = {
	tid: number;
	seriesWon: number;
	seriesDrawn: number;
	seriesLost: number;
	mapsWon: number;
	mapsLost: number;
};

export const roundRobinTable = (tids: number[], series: Series[]) => {
	const rows = new Map<number, GroupTableRow>(
		tids.map((tid) => [
			tid,
			{
				tid,
				seriesWon: 0,
				seriesDrawn: 0,
				seriesLost: 0,
				mapsWon: 0,
				mapsLost: 0,
			},
		]),
	);
	for (const s of series) {
		for (const slot of [0, 1] as const) {
			const tid = s.tids[slot];
			if (tid === null) {
				continue;
			}
			const row = rows.get(tid)!;
			row.mapsWon += s.wins[slot];
			row.mapsLost += s.wins[slot === 0 ? 1 : 0];
			if (s.done) {
				if (s.winner === undefined) {
					row.seriesDrawn += 1;
				} else if (s.winner === slot) {
					row.seriesWon += 1;
				} else {
					row.seriesLost += 1;
				}
			}
		}
	}

	// Ties are broken randomly, but consistently for the same input
	const tiebreak = new Map(tids.map((tid, i) => [tid, (tid * 7919 + i) % 101]));
	return [...rows.values()].sort(
		(a, b) =>
			b.mapsWon - a.mapsWon ||
			b.mapsWon - b.mapsLost - (a.mapsWon - a.mapsLost) ||
			b.seriesWon - a.seriesWon ||
			tiebreak.get(a.tid)! - tiebreak.get(b.tid)!,
	);
};

// GSL group of 4: two opening matches, winners match, elimination match, decider match. Top 2 advance.
export const makeGsl = (
	tids: number[],
	{ bestOf }: { bestOf: number },
): GslStage => {
	const numGroups = tids.length / 4;
	return {
		type: "gsl",
		groups: snake(tids, numGroups).map((groupTids, g) => {
			const name = GROUP_NAMES[g]!;
			const id = (x: string) => `GSL${name}-${x}`;
			const opening1 = makeSeries(
				id("O1"),
				`Group ${name} opening`,
				1,
				bestOf,
				[groupTids[0]!, groupTids[3]!],
			);
			const opening2 = makeSeries(
				id("O2"),
				`Group ${name} opening`,
				1,
				bestOf,
				[groupTids[1]!, groupTids[2]!],
			);
			const winners = makeSeries(
				id("W"),
				`Group ${name} winners match`,
				2,
				bestOf,
			);
			const elimination = makeSeries(
				id("E"),
				`Group ${name} elimination match`,
				2,
				bestOf,
			);
			const decider = makeSeries(
				id("D"),
				`Group ${name} decider match`,
				3,
				bestOf,
			);
			opening1.winnerTo = { series: winners.id, slot: 0 };
			opening2.winnerTo = { series: winners.id, slot: 1 };
			opening1.loserTo = { series: elimination.id, slot: 0 };
			opening2.loserTo = { series: elimination.id, slot: 1 };
			winners.loserTo = { series: decider.id, slot: 0 };
			elimination.winnerTo = { series: decider.id, slot: 1 };
			return {
				name,
				tids: groupTids,
				series: [opening1, opening2, winners, elimination, decider],
			};
		}),
	};
};

// Final order of a finished GSL group, best first
export const gslOrder = (group: GslStage["groups"][number]) => {
	const get = (suffix: string) =>
		group.series.find((s) => s.id.endsWith(`-${suffix}`))!;
	return [
		getWinnerTid(get("W"))!,
		getWinnerTid(get("D"))!,
		getLoserTid(get("D"))!,
		getLoserTid(get("E"))!,
	] as number[];
};

export const makeSwiss = (
	tids: number[],
	{ winsToAdvance, bestOf }: { winsToAdvance: number; bestOf: number },
): SwissStage => {
	const stage: SwissStage = {
		type: "swiss",
		tids,
		winsToAdvance,
		lossesToEliminate: winsToAdvance,
		bestOf,
		rounds: [],
	};
	addSwissRound(stage);
	return stage;
};

export const swissRecords = (stage: SwissStage) => {
	const records = new Map(
		stage.tids.map((tid) => [tid, { wins: 0, losses: 0 }]),
	);
	const opponents = new Map(stage.tids.map((tid) => [tid, new Set<number>()]));
	for (const round of stage.rounds) {
		for (const s of round) {
			const [a, b] = s.tids as [number, number];
			opponents.get(a)!.add(b);
			opponents.get(b)!.add(a);
			if (!s.done) {
				continue;
			}
			records.get(getWinnerTid(s)!)!.wins += 1;
			records.get(getLoserTid(s)!)!.losses += 1;
		}
	}
	return { records, opponents };
};

export const swissDone = (stage: SwissStage) => {
	const { records } = swissRecords(stage);
	return (
		stage.rounds.every((round) => round.every((s) => s.done)) &&
		[...records.values()].every(
			(r) =>
				r.wins >= stage.winsToAdvance || r.losses >= stage.lossesToEliminate,
		)
	);
};

// Adds the next round, if the current round is finished and teams are still playing. Returns true if a round was added.
export const addSwissRound = (stage: SwissStage) => {
	const lastRound = stage.rounds.at(-1);
	if (lastRound && !lastRound.every((s) => s.done)) {
		return false;
	}

	const { records, opponents } = swissRecords(stage);
	const active = stage.tids.filter((tid) => {
		const r = records.get(tid)!;
		return r.wins < stage.winsToAdvance && r.losses < stage.lossesToEliminate;
	});
	if (active.length < 2) {
		return false;
	}

	// Group by record, best first, and pair inside each group. An odd team out floats down to the next group.
	const byRecord = new Map<string, number[]>();
	for (const tid of active) {
		const r = records.get(tid)!;
		const key = `${r.wins}-${r.losses}`;
		byRecord.set(key, [...(byRecord.get(key) ?? []), tid]);
	}
	const keys = [...byRecord.keys()].sort((a, b) => {
		const [aw, al] = a.split("-").map(Number) as [number, number];
		const [bw, bl] = b.split("-").map(Number) as [number, number];
		return bw - aw || al - bl;
	});

	const roundIndex = stage.rounds.length;
	const round: Series[] = [];
	let carry: number[] = [];
	for (const key of keys) {
		const pool = [...carry, ...byRecord.get(key)!];
		shuffle(pool);
		carry = [];
		while (pool.length >= 2) {
			const a = pool.shift()!;
			// Avoid rematches if possible
			let idx = pool.findIndex((b) => !opponents.get(a)!.has(b));
			if (idx < 0) {
				idx = 0;
			}
			const b = pool.splice(idx, 1)[0]!;
			const ra = records.get(a)!;
			const rb = records.get(b)!;
			// Matches that decide advancement or elimination are Bo3, others Bo1
			const decisive =
				ra.wins === stage.winsToAdvance - 1 ||
				rb.wins === stage.winsToAdvance - 1 ||
				ra.losses === stage.lossesToEliminate - 1 ||
				rb.losses === stage.lossesToEliminate - 1;
			round.push(
				makeSeries(
					`SW-${roundIndex}-${round.length}`,
					`Swiss round ${roundIndex + 1} (${key})`,
					roundIndex + 1,
					decisive ? stage.bestOf : 1,
					[a, b],
				),
			);
		}
		carry = pool;
	}

	stage.rounds.push(round);
	return true;
};

// For a finished group stage: teams that advance (in seed order) and teams that are eliminated (best first)
export const groupStageResult = (
	stage: RoundRobinStage | GslStage | SwissStage,
): { advancing: number[]; eliminated: number[] } => {
	if (stage.type === "swiss") {
		const { records } = swissRecords(stage);
		const sorted = stage.tids.toSorted((a, b) => {
			const ra = records.get(a)!;
			const rb = records.get(b)!;
			return rb.wins - ra.wins || ra.losses - rb.losses;
		});
		return {
			advancing: sorted.filter(
				(tid) => records.get(tid)!.wins >= stage.winsToAdvance,
			),
			eliminated: sorted.filter(
				(tid) => records.get(tid)!.wins < stage.winsToAdvance,
			),
		};
	}

	const orders =
		stage.type === "gsl"
			? stage.groups.map(gslOrder)
			: stage.groups.map((group) =>
					roundRobinTable(group.tids, group.series).map((row) => row.tid),
				);
	const advancePerGroup = stage.type === "gsl" ? 2 : stage.advancePerGroup;

	const advancing: number[] = [];
	const eliminated: number[] = [];
	// Interleave groups: all 1st places, then all 2nd places, ...
	const maxLength = Math.max(...orders.map((order) => order.length));
	for (let place = 0; place < maxLength; place++) {
		for (const order of orders) {
			const tid = order[place];
			if (tid === undefined) {
				continue;
			}
			(place < advancePerGroup ? advancing : eliminated).push(tid);
		}
	}
	return { advancing, eliminated };
};

export const groupStageSeries = (
	stage: RoundRobinStage | GslStage | SwissStage,
) =>
	stage.type === "swiss"
		? stage.rounds.flat()
		: stage.groups.flatMap((group) => group.series);

export const groupStageDone = (
	stage: RoundRobinStage | GslStage | SwissStage,
) =>
	stage.type === "swiss"
		? swissDone(stage)
		: groupStageSeries(stage).every((s) => s.done);

export { winsNeeded };
