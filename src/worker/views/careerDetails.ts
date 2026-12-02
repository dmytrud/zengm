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
		return "Не грав";
	}
	const mpg = totals.min / totals.gp;
	const startPct = totals.gs / totals.gp;
	if (startPct >= 0.6 && mpg >= 32) {
		return "Лідер команди";
	}
	if (startPct >= 0.5) {
		return "Стартер";
	}
	if (mpg >= 20) {
		return "Ключовий запасний";
	}
	if (mpg >= 10) {
		return "Ротація";
	}
	return "Глибока лавка";
};

const getPlayoffText = (playoffRoundsWon: number, numRounds: number) => {
	if (playoffRoundsWon < 0) {
		return "Не потрапили в плей-оф";
	}
	if (playoffRoundsWon >= numRounds) {
		return "Чемпіони!";
	}
	if (playoffRoundsWon === numRounds - 1) {
		return "Програли у фіналі";
	}
	if (playoffRoundsWon === 0) {
		return "Вибули в 1-му раунді";
	}
	return `Вибули в ${playoffRoundsWon + 1}-му раунді`;
};

const MILESTONES: {
	key: "pts" | "trb" | "ast";
	label: string;
	values: number[];
}[] = [
	{
		key: "pts",
		label: "очок",
		values: [1000, 5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000],
	},
	{ key: "trb", label: "підбирань", values: [1000, 5000, 10000, 15000] },
	{ key: "ast", label: "передач", values: [1000, 5000, 10000, 15000] },
];

const CAREER_HIGHS = [
	["pts", "Очки"],
	["trb", "Підбирання"],
	["ast", "Передачі"],
	["stl", "Перехоплення"],
	["blk", "Блок-шоти"],
	["tp", "Триочкові"],
] as const;

const MOOD_TRAITS: Record<string, string> = {
	F: "Слава – хоче грати багато хвилин і бути зіркою",
	L: "Лояльність – цінує вірність своїй команді",
	$: "Гроші – головне для нього контракт",
	W: "Перемоги – хоче грати за команду-претендента",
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
					milestones.push(
						`${value.toLocaleString("uk-UA")} ${label} за кар'єру`,
					);
				}
			}
			cumulative[key] = after;
		}

		const role = noTeam ? "Без команди" : getRole(totals);
		const playoffText = teamSeason
			? getPlayoffText(teamSeason.playoffRoundsWon, numRounds)
			: undefined;
		const champion =
			teamSeason !== undefined && teamSeason.playoffRoundsWon >= numRounds;

		// Short headline describing the season
		const headlines: string[] = [];
		if (champion) {
			headlines.push("Чемпіон ліги");
		}
		if (awards.some((a) => a === "Most Valuable Player")) {
			headlines.push("MVP сезону");
		} else if (awards.some((a) => a === "Finals MVP")) {
			headlines.push("MVP фіналу");
		}
		if (awards.some((a) => a === "All-Star")) {
			headlines.push("Учасник Матчу всіх зірок");
		}
		if (totals.tids.length > 1) {
			headlines.push("Обміняний посеред сезону");
		}
		if (ovrChange !== undefined && ovrChange >= 6) {
			headlines.push("Сезон-прорив");
		} else if (ovrChange !== undefined && ovrChange <= -5) {
			headlines.push("Різкий спад");
		}
		if (gamesInjured >= 20) {
			headlines.push("Сезон, зіпсований травмами");
		}
		if (!noTeam && totals.gp === 0) {
			headlines.push(
				gamesInjured > 0
					? "Весь сезон пропустив через травму"
					: "Весь сезон просидів на лавці",
			);
		}
		if (noTeam) {
			headlines.push(
				gamesInjured >= 20
					? "Сезон пропущено через травму"
					: "Сезон без команди – жоден клуб не підписав контракт",
			);
		}
		if (headlines.length === 0) {
			headlines.push(
				role === "Лідер команди" || role === "Стартер"
					? "Стабільний сезон"
					: "Сезон у ролі запасного",
			);
		}

		const gp = totals.gp;
		seasonSummaries.push({
			season,
			age: season - p.born.year,
			team: t ? `${t.region} ${t.name}` : "Вільний агент",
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
