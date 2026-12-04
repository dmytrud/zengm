// World ranking of teams, from 1000 (best team) down to 0, in the style of the HLTV ranking: mostly results at recent events (weighted by how big the event was, how strong the field was, and how long ago it was), plus current form from map results against strong or weak opponents.

import { BASE_POINTS } from "./config.ts";
import { parsePlace } from "./tournament.ts";
import type { Tournament } from "./types.ts";

export type Achievement = {
	tid: number;
	// Calendar slot it happened in, counting over all seasons
	globalSlot: number;
	value: number;
	// For the UI
	season: number;
	tournamentId: number;
	tournamentName: string;
	place: string;
};

export type MobaRanking = {
	// Calendar slots finished, over all seasons
	globalSlot: number;
	// Map based rating, like Elo
	form: Record<number, number>;
	achievements: Achievement[];
	// The ranking, best first
	teams: { tid: number; points: number; prevRank?: number }[];
};

// Results count fully for this many calendar periods (about a third of a season), then fade out over the rest of a year
const FULL_WEIGHT_SLOTS = 3;
const ZERO_WEIGHT_SLOTS = 10;
const ACHIEVEMENT_SHARE = 0.65;
const FORM_K = 16;
const FORM_START = 1500;

const ageWeight = (age: number) => {
	if (age < FULL_WEIGHT_SLOTS) {
		return 1;
	}
	if (age >= ZERO_WEIGHT_SLOTS) {
		return 0;
	}
	return (
		1 - (age - FULL_WEIGHT_SLOTS) / (ZERO_WEIGHT_SLOTS - FULL_WEIGHT_SLOTS)
	);
};

const rankPoints = (ranking: MobaRanking) =>
	new Map(ranking.teams.map((row) => [row.tid, row.points]));

// Start a ranking from scratch. strength is any measure of how good teams are (like team ovr), best teams get 1000 and the worst 0.
export const createRanking = (
	strengths: { tid: number; strength: number }[],
): MobaRanking => {
	const values = strengths.map((row) => row.strength);
	const min = Math.min(...values);
	const max = Math.max(...values);
	const scaled = strengths
		.map(({ tid, strength }) => ({
			tid,
			fraction: max > min ? (strength - min) / (max - min) : 1,
		}))
		.sort((a, b) => b.fraction - a.fraction);

	return {
		globalSlot: 0,
		form: Object.fromEntries(
			scaled.map(({ tid, fraction }) => [
				tid,
				FORM_START + 300 * (fraction - 0.5),
			]),
		),
		// The starting ranking is a reputation that fades as real results come in
		achievements: scaled.map(({ tid, fraction }) => ({
			tid,
			globalSlot: 0,
			value: 2 * fraction,
			season: -1,
			tournamentId: -1,
			tournamentName: "Reputation",
			place: "",
		})),
		teams: scaled.map(({ tid, fraction }) => ({
			tid,
			points: Math.round(1000 * fraction),
		})),
	};
};

// Teams added later (like expansion teams) start at the bottom
export const addMissingTeams = (ranking: MobaRanking, tids: number[]) => {
	for (const tid of tids) {
		if (!ranking.teams.some((row) => row.tid === tid)) {
			ranking.teams.push({ tid, points: 0 });
			ranking.form[tid] = FORM_START - 150;
		}
	}
};

export const updateForm = (
	ranking: MobaRanking,
	winnerTid: number,
	loserTid: number,
) => {
	const winner = ranking.form[winnerTid] ?? FORM_START;
	const loser = ranking.form[loserTid] ?? FORM_START;
	const expected = 1 / (1 + 10 ** ((loser - winner) / 400));
	ranking.form[winnerTid] = winner + FORM_K * (1 - expected);
	ranking.form[loserTid] = loser - FORM_K * (1 - expected);
};

// Results of a finished tournament. Bigger prize pools and stronger fields are worth more.
export const addTournament = (
	ranking: MobaRanking,
	t: Tournament,
	season: number,
	maxPrizePool: number,
) => {
	const points = rankPoints(ranking);
	const field = t.placements.map((p) => points.get(p.tid) ?? 0);
	// Average ranking points of the 8 best teams there, 0 to 1
	const fieldStrength =
		field
			.toSorted((a, b) => b - a)
			.slice(0, 8)
			.reduce((sum, x) => sum + x, 0) /
		Math.min(8, Math.max(1, field.length)) /
		1000;
	const prizeWeight = Math.sqrt(t.prizePool / Math.max(1, maxPrizePool));
	const eventWeight = 0.5 * prizeWeight + 0.5 * fieldStrength;

	for (const placement of t.placements) {
		const [from, to] = parsePlace(placement.place);
		let placeValue = 0;
		for (let i = from; i <= to; i++) {
			placeValue += BASE_POINTS[i - 1] ?? 0;
		}
		placeValue /= (to - from + 1) * BASE_POINTS[0]!;

		ranking.achievements.push({
			tid: placement.tid,
			globalSlot: ranking.globalSlot,
			value: eventWeight * placeValue,
			season,
			tournamentId: t.id,
			tournamentName: t.name,
			place: placement.place,
		});
	}
};

// Recompute the points of every team
export const updateRanking = (ranking: MobaRanking) => {
	// Forget results too old to count
	ranking.achievements = ranking.achievements.filter(
		(a) => ranking.globalSlot - a.globalSlot < ZERO_WEIGHT_SLOTS,
	);

	const tids = ranking.teams.map((row) => row.tid);
	const achievement = new Map<number, number>(tids.map((tid) => [tid, 0]));
	for (const a of ranking.achievements) {
		if (achievement.has(a.tid)) {
			achievement.set(
				a.tid,
				achievement.get(a.tid)! +
					a.value * ageWeight(ranking.globalSlot - a.globalSlot),
			);
		}
	}

	const maxAchievement = Math.max(1e-9, ...achievement.values());
	const forms = tids.map((tid) => ranking.form[tid] ?? FORM_START);
	const minForm = Math.min(...forms);
	const maxForm = Math.max(...forms);

	const raw = tids.map((tid) => {
		const form = ranking.form[tid] ?? FORM_START;
		const formFraction =
			maxForm > minForm ? (form - minForm) / (maxForm - minForm) : 1;
		return {
			tid,
			raw:
				ACHIEVEMENT_SHARE * (achievement.get(tid)! / maxAchievement) +
				(1 - ACHIEVEMENT_SHARE) * formFraction,
		};
	});
	const maxRaw = Math.max(1e-9, ...raw.map((row) => row.raw));

	const prevRanks = new Map(ranking.teams.map((row, i) => [row.tid, i + 1]));
	ranking.teams = raw
		.map(({ tid, raw }) => ({
			tid,
			points: Math.max(0, Math.round((1000 * raw) / maxRaw)),
			prevRank: prevRanks.get(tid),
		}))
		.sort((a, b) => b.points - a.points);
};
