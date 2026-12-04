import { BASE_POINTS, PRIZE_SHARES } from "./config.ts";
import {
	addSwissRound,
	groupStageDone,
	groupStageResult,
	groupStageSeries,
	gslOrder,
	makeGsl,
	makeRoundRobin,
	makeSwiss,
	roundRobinTable,
	snake,
	swissDone,
	swissRecords,
} from "./groups.ts";
import {
	bracketDone,
	bracketPlacements,
	bracketWinner,
	isPlayable,
	makeDoubleElim,
	makeSingleElim,
	placeRange,
	propagate,
	recordMap,
} from "./series.ts";
import type { GroupStage, Placement, Series, Tournament } from "./types.ts";

export const largestPowerOf2AtMost = (x: number) => {
	let p = 1;
	while (p * 2 <= x) {
		p *= 2;
	}
	return p;
};

// "5-8th" -> [5, 8], "1st" -> [1, 1]
export const parsePlace = (place: string): [number, number] => {
	const from = Number.parseInt(place);
	const parts = place.split("-");
	const to = parts.length > 1 ? Number.parseInt(parts[1]!) : from;
	return [from, to];
};

const average = (values: number[], from: number, to: number) => {
	let sum = 0;
	for (let i = from; i <= to; i++) {
		sum += values[i - 1] ?? 0;
	}
	return sum / (to - from + 1);
};

const getPrizeShares = (numTeams: number) => {
	const shares = PRIZE_SHARES[numTeams];
	if (shares) {
		return shares;
	}

	// Smaller events: take the top of the 8 team table, renormalized to 100%
	const top = PRIZE_SHARES[8]!.slice(0, numTeams);
	const sum = top.reduce((a, b) => a + b, 0);
	return top.map((share) => (100 * share) / sum);
};

const startGroups = (t: Tournament) => {
	const allTids = [...t.invited, ...t.qualified];
	const n = largestPowerOf2AtMost(allTids.length);
	const tids = allTids.slice(0, n);

	t.numTeams = n;
	t.numPlayoffTeams = Math.max(2, n / 2);

	if (t.groupFormat === "swiss" && n < 8) {
		t.groupFormat = "roundRobin";
	}
	if (t.groupFormat === "gsl" && n < 4) {
		t.groupFormat = "roundRobin";
	}
	if (t.groupFormat === "roundRobin") {
		t.groupSize = Math.min(t.groupSize, n);
	}

	if (t.groupFormat === "swiss") {
		t.groups = makeSwiss(tids, {
			winsToAdvance: n >= 16 ? 3 : 2,
			bestOf: 3,
		});
	} else if (t.groupFormat === "gsl") {
		t.groups = makeGsl(tids, { bestOf: 3 });
	} else {
		const numGroups = n / t.groupSize;
		t.groups = makeRoundRobin(tids, {
			numGroups,
			advancePerGroup: t.numPlayoffTeams / numGroups,
			bestOf: 2,
		});
	}

	t.status = "groups";
};

// Places for teams eliminated in the group stage, best first. Teams with the same record (swiss) or the same place in their group share a place range.
const groupPlacements = (stage: GroupStage, numAdvancing: number) => {
	const tiers: number[][] = [];
	if (stage.type === "swiss") {
		const { records } = swissRecords(stage);
		const { eliminated } = groupStageResult(stage);
		for (const tid of eliminated) {
			const wins = records.get(tid)!.wins;
			const lastTier = tiers.at(-1);
			if (lastTier && records.get(lastTier[0]!)!.wins === wins) {
				lastTier.push(tid);
			} else {
				tiers.push([tid]);
			}
		}
	} else {
		const orders =
			stage.type === "gsl"
				? stage.groups.map(gslOrder)
				: stage.groups.map((group) =>
						roundRobinTable(group.tids, group.series).map((row) => row.tid),
					);
		const advancePerGroup = stage.type === "gsl" ? 2 : stage.advancePerGroup;
		const maxLength = Math.max(...orders.map((order) => order.length));
		for (let place = advancePerGroup; place < maxLength; place++) {
			const tier: number[] = [];
			for (const order of orders) {
				const tid = order[place];
				if (tid !== undefined) {
					tier.push(tid);
				}
			}
			tiers.push(tier);
		}
	}

	const output: { tid: number; place: string; rank: number }[] = [];
	let start = numAdvancing + 1;
	for (const tier of tiers) {
		const place = placeRange(start, start + tier.length - 1);
		for (const tid of tier) {
			output.push({ tid, place, rank: start });
		}
		start += tier.length;
	}
	return output;
};

const startPlayoffs = (t: Tournament) => {
	const groups = t.groups!;
	const { advancing } = groupStageResult(groups);

	// Teams knocked out in the group stage get their places now
	t.placements = groupPlacements(groups, advancing.length).map((row) => ({
		...row,
		points: 0,
		prize: 0,
	}));

	if (t.playoffFormat === "doubleElim" && advancing.length >= 4) {
		t.playoffs = makeDoubleElim(advancing, {
			bestOf: 3,
			finalBestOf: t.finalBestOf,
			// Like at The International, the first lower bracket round is a single map
			lowerR1BestOf: t.kind === "ti" ? 1 : 3,
		});
	} else {
		t.playoffFormat = "singleElim";
		t.playoffs = makeSingleElim(advancing, {
			bestOf: 3,
			finalBestOf: t.finalBestOf,
		});
	}

	t.status = "playoffs";
};

const finishTournament = (t: Tournament) => {
	const shares = getPrizeShares(t.numTeams);
	const placements = [
		...bracketPlacements(t.playoffs!),
		...t.placements.map(({ tid, place, rank }) => ({ tid, place, rank })),
	].toSorted((a, b) => a.rank - b.rank);

	t.placements = placements.map(({ tid, place, rank }): Placement => {
		const [from, to] = parsePlace(place);
		return {
			tid,
			place,
			rank,
			points: Math.round(t.pointsScale * average(BASE_POINTS, from, to)),
			prize: Math.round((t.prizePool * average(shares, from, to)) / 100),
		};
	});

	t.status = "done";
};

// Start a tournament: invited teams go straight to the group stage, the qualifier pool plays for the remaining spots. Both lists are best first.
export const startTournament = (
	t: Tournament,
	invited: number[],
	qualifierPool: number[],
) => {
	t.invited = [...invited];
	t.qualified = [];
	t.qualifierTids = [];
	t.placements = [];

	let pool = [...qualifierPool];

	// Every qualifying spot needs a bracket of at least 2 teams. Spots that can't get one go to the best teams in the pool.
	let numBrackets = t.qualifierSlots;
	while (
		numBrackets > 0 &&
		pool.length - (t.qualifierSlots - numBrackets) < 2 * numBrackets
	) {
		numBrackets -= 1;
	}
	const directInvites = t.qualifierSlots - numBrackets;
	if (directInvites > 0) {
		t.invited.push(...pool.slice(0, directInvites));
		pool = pool.slice(directInvites);
	}

	if (numBrackets === 0) {
		startGroups(t);
		return;
	}

	const bracketSize = Math.min(
		t.qualifierBracketSize,
		largestPowerOf2AtMost(Math.floor(pool.length / numBrackets)),
	);
	t.qualifierBracketSize = bracketSize;
	t.qualifierTids = pool.slice(0, bracketSize * numBrackets);
	t.qualifier = {
		type: "qualifier",
		brackets: snake(t.qualifierTids, numBrackets).map((tids, i) =>
			makeSingleElim(tids, {
				bestOf: 3,
				finalBestOf: 3,
				idPrefix: `Q${i + 1}-`,
			}),
		),
	};
	t.status = "qualifier";
};

// Every series of a tournament, from all stages
export const tournamentSeries = (t: Tournament): Series[] => [
	...(t.qualifier?.brackets.flatMap((bracket) => bracket.series) ?? []),
	...(t.groups ? groupStageSeries(t.groups) : []),
	...(t.playoffs?.series ?? []),
];

export const playableSeries = (t: Tournament) => {
	if (t.status === "upcoming" || t.status === "done") {
		return [];
	}
	return tournamentSeries(t).filter(isPlayable);
};

// The series with this id, and the other series of its bracket or group, which winners and losers can move to
const locateSeries = (t: Tournament, id: string) => {
	const lists: Series[][] = [];
	for (const bracket of t.qualifier?.brackets ?? []) {
		lists.push(bracket.series);
	}
	if (t.groups) {
		if (t.groups.type === "swiss") {
			lists.push(...t.groups.rounds);
		} else {
			for (const group of t.groups.groups) {
				lists.push(group.series);
			}
		}
	}
	if (t.playoffs) {
		lists.push(t.playoffs.series);
	}

	for (const list of lists) {
		const series = list.find((s) => s.id === id);
		if (series) {
			return { series, siblings: list };
		}
	}
};

// Returns true if the map was recorded
export const recordTournamentMap = (
	t: Tournament,
	seriesId: string,
	winnerTid: number,
) => {
	const location = locateSeries(t, seriesId);
	if (!location || !isPlayable(location.series)) {
		return false;
	}
	const { series, siblings } = location;
	if (series.tids[0] !== winnerTid && series.tids[1] !== winnerTid) {
		return false;
	}

	const seriesOver = recordMap(series, winnerTid);
	if (seriesOver) {
		propagate(siblings, series);
	}
	return true;
};

// Move to the next stage when the current one is over. Returns true if anything changed.
export const advanceTournament = (t: Tournament) => {
	let changed = false;

	for (;;) {
		if (
			t.status === "qualifier" &&
			t.qualifier!.brackets.every((bracket) => bracketDone(bracket))
		) {
			for (const bracket of t.qualifier!.brackets) {
				const winner = bracketWinner(bracket);
				if (winner !== undefined && winner !== null) {
					t.qualified.push(winner);
				}
			}
			startGroups(t);
			changed = true;
			continue;
		}

		if (t.status === "groups") {
			const groups = t.groups!;
			if (
				groups.type === "swiss" &&
				!swissDone(groups) &&
				addSwissRound(groups)
			) {
				changed = true;
				continue;
			}
			if (groupStageDone(groups)) {
				startPlayoffs(t);
				changed = true;
				continue;
			}
		}

		if (t.status === "playoffs" && bracketDone(t.playoffs!)) {
			finishTournament(t);
			changed = true;
			continue;
		}

		break;
	}

	return changed;
};

export const tournamentWinner = (t: Tournament) =>
	t.status === "done"
		? t.placements.find((placement) => placement.rank === 1)?.tid
		: undefined;
