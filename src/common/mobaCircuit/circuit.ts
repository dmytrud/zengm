import { choice, randInt, shuffle } from "../random.ts";
import {
	MAJOR_CITIES,
	MIN_TEAMS_FOR_TIER_2,
	NUM_TIER_1,
	OPERATOR_BRANDS,
	OPERATOR_EVENT_TYPES,
	POINTS_SCALE,
	PRIZE_POOLS,
	SUMMER_EVENT_NAMES,
	TI_NAME,
	TIER_2_EVENT_TYPES,
} from "./config.ts";
import {
	advanceTournament,
	largestPowerOf2AtMost,
	playableSeries,
	recordTournamentMap,
	startTournament,
	tournamentWinner,
} from "./tournament.ts";
import type {
	MobaCircuit,
	Period,
	ScheduledMap,
	Tournament,
	TournamentKind,
} from "./types.ts";

export type CircuitEvent =
	| { type: "tournamentStarted"; tournamentId: number }
	| { type: "tournamentDone"; tournamentId: number }
	| { type: "slotDone"; slot: number }
	| { type: "circuitDone"; champion: number | undefined };

const randomAmount = ([min, max]: readonly [number, number], factor: number) =>
	Math.round((min + Math.random() * (max - min)) * factor);

export const getTournament = (circuit: MobaCircuit, id: number) => {
	const t = circuit.tournaments.find((t) => t.id === id);
	if (!t) {
		throw new Error(`Tournament ${id} not found`);
	}
	return t;
};

// Teams sorted by circuit points this season, ties broken by the seeding at the start of the season
export const rankTeams = (circuit: MobaCircuit, tids?: number[]) => {
	const seedIndex = new Map(circuit.seedOrder.map((tid, i) => [tid, i]));
	return (tids ?? circuit.seedOrder).toSorted(
		(a, b) =>
			(circuit.points[b] ?? 0) - (circuit.points[a] ?? 0) ||
			(seedIndex.get(a) ?? Infinity) - (seedIndex.get(b) ?? Infinity),
	);
};

type CalendarEntry = {
	kind: TournamentKind;
	period: Period;
};

const makeCalendar = (): CalendarEntry[] => {
	const calendar: CalendarEntry[] = [];
	const operators = (period: Period, min: number, max: number) => {
		const num = randInt(min, max);
		for (let i = 0; i < num; i++) {
			calendar.push({ kind: "operator", period });
		}
	};

	operators("Winter", 1, 2);
	calendar.push({ kind: "major", period: "Winter" });
	operators("Spring", 1, 2);
	calendar.push({ kind: "major", period: "Spring" });
	operators("Summer", 1, 1);
	calendar.push({ kind: "summer", period: "Summer" });
	operators("Autumn", 0, 1);
	calendar.push({ kind: "ti", period: "Autumn" });

	return calendar;
};

export const createCircuit = ({
	season,
	seedOrder,
	salaryCapFactor = 1,
}: {
	season: number;
	// All teams, best first
	seedOrder: number[];
	salaryCapFactor?: number;
}): MobaCircuit => {
	const numTeams = seedOrder.length;
	const hasTier2 = numTeams >= MIN_TEAMS_FOR_TIER_2;
	const tier1 = hasTier2 ? seedOrder.slice(0, NUM_TIER_1) : [...seedOrder];
	const tier2 = hasTier2 ? seedOrder.slice(NUM_TIER_1) : [];

	// Size of the biggest events, smaller in leagues with few teams
	const bigSize = Math.max(2, Math.min(16, largestPowerOf2AtMost(numTeams)));

	const brands = [...OPERATOR_BRANDS];
	shuffle(brands);
	let brandIndex = 0;
	const nextBrand = () => {
		const brand = brands[brandIndex % brands.length]!;
		brandIndex += 1;
		return brand;
	};
	const cities = [...MAJOR_CITIES];
	shuffle(cities);

	const tournaments: Tournament[] = [];
	const slots: number[][] = [];

	const addTournament = (
		info: Pick<
			Tournament,
			| "name"
			| "kind"
			| "tier"
			| "period"
			| "slot"
			| "numTeams"
			| "qualifierSlots"
			| "qualifierBracketSize"
			| "finalBestOf"
			| "prizePool"
			| "pointsScale"
		>,
	) => {
		const t: Tournament = {
			...info,
			id: tournaments.length,
			status: "upcoming",
			numPlayoffTeams: Math.max(2, info.numTeams / 2),
			groupFormat: choice(["swiss", "roundRobin", "gsl"] as const),
			groupSize: info.numTeams >= 16 && Math.random() < 0.4 ? 8 : 4,
			playoffFormat:
				info.kind === "ti"
					? "doubleElim"
					: choice(["singleElim", "doubleElim"] as const),
			invited: [],
			qualifierTids: [],
			qualified: [],
			placements: [],
		};
		tournaments.push(t);
		return t;
	};

	for (const [slot, { kind, period }] of makeCalendar().entries()) {
		const ids: number[] = [];

		// Tier 1 event
		let t1: Tournament;
		if (kind === "operator") {
			const size = bigSize >= 16 ? choice([8, 16]) : bigSize;
			const key = size >= 16 ? "tier1Operator16" : "tier1Operator8";
			t1 = addTournament({
				name: `${nextBrand()} ${choice(OPERATOR_EVENT_TYPES)}`,
				kind,
				tier: 1,
				period,
				slot,
				numTeams: size,
				qualifierSlots: Math.max(
					1,
					size >= 16 ? choice([2, 4]) : choice([1, 2]) * (size / 8),
				),
				qualifierBracketSize: choice([4, 8]),
				finalBestOf: size >= 16 ? 5 : choice([3, 5]),
				prizePool: randomAmount(PRIZE_POOLS[key], salaryCapFactor),
				pointsScale: POINTS_SCALE[key],
			});
		} else {
			const name =
				kind === "ti"
					? TI_NAME
					: kind === "summer"
						? choice(SUMMER_EVENT_NAMES)
						: `${cities.pop() ?? period} Major`;
			t1 = addTournament({
				name,
				kind,
				tier: 1,
				period,
				slot,
				numTeams: bigSize,
				qualifierSlots: Math.max(1, bigSize / 4),
				// The International has big regional qualifiers, which leaves no teams for a tier 2 event at the same time
				qualifierBracketSize: kind === "ti" ? 8 : 4,
				finalBestOf: bigSize >= 8 ? 5 : 3,
				prizePool: randomAmount(PRIZE_POOLS[kind], salaryCapFactor),
				pointsScale: POINTS_SCALE[kind],
			});
		}
		ids.push(t1.id);

		// Tier 2 event at the same time, for teams not playing in the tier 1 event or its qualifier
		const teamsLeft =
			numTeams - t1.numTeams - t1.qualifierSlots * t1.qualifierBracketSize;
		if (hasTier2 && kind !== "ti" && teamsLeft >= 8) {
			const size = teamsLeft >= 20 ? choice([8, 16]) : 8;
			const key = size >= 16 ? "tier2Operator16" : "tier2Operator8";
			const t2 = addTournament({
				name: `${nextBrand()} ${choice(TIER_2_EVENT_TYPES)}`,
				kind: "operator",
				tier: 2,
				period,
				slot,
				numTeams: size,
				qualifierSlots: size >= 16 ? choice([2, 4]) : choice([1, 2]),
				qualifierBracketSize: 4,
				finalBestOf: 3,
				prizePool: randomAmount(PRIZE_POOLS[key], salaryCapFactor),
				pointsScale: POINTS_SCALE[key],
			});
			ids.push(t2.id);
		}

		slots.push(ids);
	}

	return {
		season,
		seedOrder: [...seedOrder],
		tier1,
		tier2,
		points: {},
		prizes: {},
		tournaments,
		slots,
		currentSlot: -1,
		today: [],
	};
};

// Operators mostly invite the best teams, but not always all of them
const pickOperatorInvites = (ranked: number[], num: number) => {
	const picked = new Set(
		ranked
			.map((tid, i) => ({ tid, score: i + Math.random() * 6 }))
			.sort((a, b) => a.score - b.score)
			.slice(0, num)
			.map((row) => row.tid),
	);
	return ranked.filter((tid) => picked.has(tid));
};

const startSlot = (
	circuit: MobaCircuit,
	slot: number,
	events: CircuitEvent[],
) => {
	const ranked = rankTeams(circuit);
	const tier1 = new Set(circuit.tier1);
	const used = new Set<number>();

	for (const id of circuit.slots[slot]!) {
		const t = getTournament(circuit, id);
		const available = ranked.filter((tid) => !used.has(tid));
		const numInvited = Math.max(0, t.numTeams - t.qualifierSlots);

		let invited: number[];
		if (t.kind !== "operator") {
			// Big events invite the teams with the most circuit points
			invited = available.slice(0, numInvited);
		} else {
			const preferred = available.filter((tid) =>
				t.tier === 1 ? tier1.has(tid) : !tier1.has(tid),
			);
			invited = pickOperatorInvites(
				preferred.length >= numInvited ? preferred : available,
				numInvited,
			);
		}

		const invitedSet = new Set(invited);
		const qualifierPool = available
			.filter((tid) => !invitedSet.has(tid))
			.slice(0, t.qualifierSlots * t.qualifierBracketSize);

		startTournament(t, invited, qualifierPool);
		for (const tid of [...t.invited, ...t.qualifierTids]) {
			used.add(tid);
		}
		events.push({ type: "tournamentStarted", tournamentId: t.id });
	}
};

const awardTournament = (circuit: MobaCircuit, t: Tournament) => {
	for (const placement of t.placements) {
		circuit.points[placement.tid] =
			(circuit.points[placement.tid] ?? 0) + placement.points;
		circuit.prizes[placement.tid] =
			(circuit.prizes[placement.tid] ?? 0) + placement.prize;
	}
};

export const circuitOver = (circuit: MobaCircuit) =>
	circuit.currentSlot >= circuit.slots.length;

// Start, advance and finish tournaments until something needs games to be played. Returns what happened, for news and finances.
export const advanceCircuit = (circuit: MobaCircuit): CircuitEvent[] => {
	const events: CircuitEvent[] = [];

	if (circuit.currentSlot < 0) {
		circuit.currentSlot = 0;
		startSlot(circuit, 0, events);
	}

	while (!circuitOver(circuit)) {
		const tournaments = circuit.slots[circuit.currentSlot]!.map((id) =>
			getTournament(circuit, id),
		);
		for (const t of tournaments) {
			const wasDone = t.status === "done";
			advanceTournament(t);
			if (!wasDone && t.status === "done") {
				awardTournament(circuit, t);
				events.push({ type: "tournamentDone", tournamentId: t.id });
			}
		}

		if (!tournaments.every((t) => t.status === "done")) {
			break;
		}

		events.push({ type: "slotDone", slot: circuit.currentSlot });
		circuit.currentSlot += 1;
		if (circuitOver(circuit)) {
			const ti = circuit.tournaments.findLast((t) => t.kind === "ti");
			circuit.champion = ti ? tournamentWinner(ti) : undefined;
			events.push({ type: "circuitDone", champion: circuit.champion });
		} else {
			startSlot(circuit, circuit.currentSlot, events);
		}
	}

	return events;
};

// Pick the maps to play today: at most one per team, earliest rounds first. Map 1 of a series is hosted by the higher seed, then it alternates (the sim has no home advantage in moba anyway).
export const scheduleDay = (circuit: MobaCircuit): ScheduledMap[] => {
	const busy = new Set<number>();
	const maps: ScheduledMap[] = [];

	if (!circuitOver(circuit) && circuit.currentSlot >= 0) {
		for (const id of circuit.slots[circuit.currentSlot]!) {
			const t = getTournament(circuit, id);
			const series = playableSeries(t).toSorted(
				(a, b) => a.round - b.round || a.id.localeCompare(b.id),
			);
			for (const s of series) {
				const [a, b] = s.tids as [number, number];
				if (busy.has(a) || busy.has(b)) {
					continue;
				}
				busy.add(a);
				busy.add(b);
				const mapNumber = s.wins[0] + s.wins[1];
				const [homeTid, awayTid] = mapNumber % 2 === 0 ? [a, b] : [b, a];
				maps.push({ tournamentId: t.id, seriesId: s.id, homeTid, awayTid });
			}
		}
	}

	circuit.today = maps;
	return maps;
};

// Record the winners of maps that were scheduled with scheduleDay
export const recordResults = (
	circuit: MobaCircuit,
	results: { tids: [number, number]; winnerTid: number }[],
) => {
	for (const { tids, winnerTid } of results) {
		const index = circuit.today.findIndex(
			(map) =>
				(map.homeTid === tids[0] && map.awayTid === tids[1]) ||
				(map.homeTid === tids[1] && map.awayTid === tids[0]),
		);
		if (index < 0) {
			continue;
		}
		const map = circuit.today[index]!;
		circuit.today.splice(index, 1);
		recordTournamentMap(
			getTournament(circuit, map.tournamentId),
			map.seriesId,
			winnerTid,
		);
	}
};

// The tournament a team is playing in right now, if any
export const currentTournamentOfTeam = (circuit: MobaCircuit, tid: number) => {
	if (circuitOver(circuit) || circuit.currentSlot < 0) {
		return;
	}
	for (const id of circuit.slots[circuit.currentSlot]!) {
		const t = getTournament(circuit, id);
		if (t.invited.includes(tid) || t.qualifierTids.includes(tid)) {
			return t;
		}
	}
};
