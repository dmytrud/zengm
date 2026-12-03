import type { Player } from "../../common/types.ts";
import { formatPlayerAwardName } from "../../common/awards.ts";
import { PHASE } from "../../common/constants.ts";
import { idb } from "../db/index.ts";
import { g } from "../util/index.ts";

// Per-season breakdown and career highlights for the career mode page

type SeasonTotals = {
	gp: number;
	gs: number;
	min: number;
	pts: number;
	trb: number;
	ast: number;
	stl: number;
	blk: number;
	tids: number[];
};

const sumSeason = (p: Player, season: number, playoffs: boolean) => {
	const totals: SeasonTotals = {
		gp: 0,
		gs: 0,
		min: 0,
		pts: 0,
		trb: 0,
		ast: 0,
		stl: 0,
		blk: 0,
		tids: [],
	};
	for (const row of p.stats as any[]) {
		if (row.season !== season || row.playoffs !== playoffs) {
			continue;
		}
		totals.gp += row.gp ?? 0;
		totals.gs += row.gs ?? 0;
		totals.min += row.min ?? 0;
		totals.pts += row.pts ?? 0;
		totals.trb += (row.orb ?? 0) + (row.drb ?? 0);
		totals.ast += row.ast ?? 0;
		totals.stl += row.stl ?? 0;
		totals.blk += row.blk ?? 0;
		if (row.tid >= 0 && !totals.tids.includes(row.tid)) {
			totals.tids.push(row.tid);
		}
	}
	return totals;
};

const getRole = (totals: SeasonTotals) => {
	if (totals.gp === 0) {
		return "Did not play";
	}
	const mpg = totals.min / totals.gp;
	const startPct = totals.gs / totals.gp;
	if (startPct >= 0.6 && mpg >= 32) {
		return "Team leader";
	}
	if (startPct >= 0.5) {
		return "Starter";
	}
	if (mpg >= 20) {
		return "Key reserve";
	}
	if (mpg >= 10) {
		return "Rotation";
	}
	return "Deep bench";
};

const getPlayoffText = (playoffRoundsWon: number, numRounds: number) => {
	if (playoffRoundsWon < 0) {
		return "Missed the playoffs";
	}
	if (playoffRoundsWon >= numRounds) {
		return "Champions!";
	}
	if (playoffRoundsWon === numRounds - 1) {
		return "Lost in the finals";
	}
	if (playoffRoundsWon === 0) {
		return "Lost in the 1st round";
	}
	return `Lost in round ${playoffRoundsWon + 1}`;
};

const MILESTONES: {
	key: "pts" | "trb" | "ast";
	label: string;
	values: number[];
}[] = [
	{
		key: "pts",
		label: "points",
		values: [1000, 5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000],
	},
	{ key: "trb", label: "rebounds", values: [1000, 5000, 10000, 15000] },
	{ key: "ast", label: "assists", values: [1000, 5000, 10000, 15000] },
];

const CAREER_HIGHS = [
	["pts", "Points"],
	["trb", "Rebounds"],
	["ast", "Assists"],
	["stl", "Steals"],
	["blk", "Blocks"],
	["tp", "Three pointers"],
] as const;

const MOOD_TRAITS: Record<string, string> = {
	F: "Fame – wants playing time and to be a star",
	L: "Loyalty – values staying with his team",
	$: "Money – the contract matters most",
	W: "Winning – wants to play for a contender",
};

export const getCareerDetails = async (p: Player) => {
	const seasonsWithGames = new Set(
		(p.stats as any[])
			.filter((row) => !row.playoffs && (row.gp ?? 0) > 0)
			.map((row) => row.season as number),
	);

	// Also include seasons after the draft where the player was in the league but did not play, like an unsigned free agent. Skip the current season until its regular season is over.
	const currentSeason = g.get("season");
	const lastFinishedSeason =
		g.get("phase") > PHASE.PLAYOFFS ? currentSeason : currentSeason - 1;
	const lastActiveSeason = Number.isFinite(p.retiredYear)
		? p.retiredYear
		: lastFinishedSeason;
	const seasonsWithoutGames = new Set<number>();
	for (const r of p.ratings) {
		if (
			r.season > p.draft.year &&
			r.season <= Math.min(lastActiveSeason, lastFinishedSeason) &&
			!seasonsWithGames.has(r.season)
		) {
			seasonsWithoutGames.add(r.season);
		}
	}

	const seasons = Array.from(
		new Set([...seasonsWithGames, ...seasonsWithoutGames]),
	).sort((a, b) => a - b);

	const cumulative = { pts: 0, trb: 0, ast: 0 };
	const seasonSummaries = [];

	for (const season of seasons) {
		const totals = sumSeason(p, season, false);
		const playoffTotals = sumSeason(p, season, true);
		const mainTid = totals.tids.at(-1);
		const noTeam = mainTid === undefined;
		const t =
			mainTid !== undefined ? g.get("teamInfoCache")[mainTid] : undefined;

		const teamSeason =
			mainTid === undefined
				? undefined
				: ((await idb.cache.teamSeasons.indexGet("teamSeasonsByTidSeason", [
						mainTid,
						season,
					])) ??
					(await idb.merged.teamSeasons.getAll({ season })).find(
						(ts) => ts.tid === mainTid,
					));

		const numRounds = g.get("numGamesPlayoffSeries", season).length;

		const ratingsRows = p.ratings.filter((r) => r.season === season);
		const prevRatings = p.ratings.findLast((r) => r.season < season);
		const ovr = ratingsRows.at(-1)?.ovr;
		const ovrChange =
			ovr !== undefined && prevRatings ? ovr - prevRatings.ovr : undefined;

		const awards = p.awards
			.filter((award) => award.season === season)
			.map((award) => formatPlayerAwardName(award as any));

		const injuries = p.injuries.filter((injury) => injury.season === season);
		const gamesInjured = injuries.reduce(
			(sum, injury) => sum + injury.games,
			0,
		);

		const milestones: string[] = [];
		for (const { key, label, values } of MILESTONES) {
			const before = cumulative[key];
			const after = before + totals[key] + playoffTotals[key];
			for (const value of values) {
				if (before < value && after >= value) {
					milestones.push(`${value.toLocaleString("en-US")} career ${label}`);
				}
			}
			cumulative[key] = after;
		}

		const role = noTeam ? "No team" : getRole(totals);
		const playoffText = teamSeason
			? getPlayoffText(teamSeason.playoffRoundsWon, numRounds)
			: undefined;
		const champion =
			teamSeason !== undefined && teamSeason.playoffRoundsWon >= numRounds;

		// Short headline describing the season
		const headlines: string[] = [];
		if (champion) {
			headlines.push("League champion");
		}
		if (awards.some((a) => a === "Most Valuable Player")) {
			headlines.push("Season MVP");
		} else if (awards.some((a) => a === "Finals MVP")) {
			headlines.push("Finals MVP");
		}
		if (awards.some((a) => a === "All-Star")) {
			headlines.push("All-Star");
		}
		if (totals.tids.length > 1) {
			headlines.push("Traded mid-season");
		}
		if (ovrChange !== undefined && ovrChange >= 6) {
			headlines.push("Breakout season");
		} else if (ovrChange !== undefined && ovrChange <= -5) {
			headlines.push("Sharp decline");
		}
		if (gamesInjured >= 20) {
			headlines.push("Season ruined by injuries");
		}
		if (!noTeam && totals.gp === 0) {
			headlines.push(
				gamesInjured > 0
					? "Missed the whole season injured"
					: "Spent the whole season on the bench",
			);
		}
		if (noTeam) {
			headlines.push(
				gamesInjured >= 20
					? "Season lost to injury"
					: "Season without a team – no club signed him",
			);
		}
		if (headlines.length === 0) {
			headlines.push(
				role === "Team leader" || role === "Starter"
					? "Solid season"
					: "Season as a reserve",
			);
		}

		const gp = totals.gp;
		seasonSummaries.push({
			season,
			age: season - p.born.year,
			team: t ? `${t.region} ${t.name}` : "Free agent",
			abbrev: t?.abbrev ?? "FA",
			noTeam,
			numTeams: totals.tids.length,
			won: teamSeason?.won,
			lost: teamSeason?.lost,
			playoffText,
			champion,
			role,
			gp,
			gs: totals.gs,
			mpg: gp > 0 ? totals.min / gp : 0,
			ppg: gp > 0 ? totals.pts / gp : 0,
			rpg: gp > 0 ? totals.trb / gp : 0,
			apg: gp > 0 ? totals.ast / gp : 0,
			playoffGp: playoffTotals.gp,
			playoffPpg:
				playoffTotals.gp > 0 ? playoffTotals.pts / playoffTotals.gp : 0,
			ovr,
			ovrChange,
			awards,
			injuries: injuries.map((injury) => ({
				type: injury.type,
				games: injury.games,
			})),
			gamesInjured,
			milestones,
			notes: (p.career?.history ?? []).filter((note) => note.season === season),
			headline: headlines.join(" · "),
		});
	}

	// Career highs in a single game
	const careerHighs = [];
	for (const [key, label] of CAREER_HIGHS) {
		let best: { value: number; season: number; playoffs: boolean } | undefined;
		for (const row of p.stats as any[]) {
			const max = row[`${key}Max`];
			if (Array.isArray(max) && (best === undefined || max[0] > best.value)) {
				best = { value: max[0], season: row.season, playoffs: row.playoffs };
			}
		}
		if (best && best.value > 0) {
			careerHighs.push({ label, ...best });
		}
	}

	const championships = seasonSummaries.filter((s) => s.champion).length;
	const allStars = p.awards.filter((a) => a.type === "All-Star").length;

	return {
		seasonSummaries,
		careerHighs,
		careerTotals: cumulative,
		championships,
		allStars,
		moodTraits: p.moodTraits.map((trait) => MOOD_TRAITS[trait] ?? trait),
	};
};
