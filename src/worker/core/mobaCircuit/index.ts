import { PHASE, SALARY_CAP_SCALE } from "../../../common/constants.ts";
import { levelToAmount } from "../../../common/budgetLevels.ts";
import {
	advanceCircuit,
	type CircuitEvent,
	circuitOver,
	createCircuit,
	getTournament,
	recordResults,
	scheduleDay,
} from "../../../common/mobaCircuit/circuit.ts";
import {
	addMissingTeams,
	addTournament,
	createRanking,
	type MobaRanking,
	updateForm,
	updateRanking,
} from "../../../common/mobaCircuit/ranking.ts";
import type {
	MobaCircuit,
	Tournament,
} from "../../../common/mobaCircuit/types.ts";
import type { Conditions, GameResults } from "../../../common/types.ts";
import { idb } from "../../db/index.ts";
import { g, helpers, local, logEvent, sim } from "../../util/index.ts";
import { payContracts } from "../contract/index.ts";
import {
	getActualAttendance,
	getAutoTicketPrice,
	getBaseAttendance,
} from "../game/attendance.ts";
import player from "../player/index.ts";
import setSchedule from "../season/setSchedule.ts";
import team from "../team/index.ts";

// Revenue formulas were made for an 82 game basketball season, so a whole moba season pays like 82 of those games
const REVENUE_GAMES_PER_SEASON = 82;

// g.get throws for attributes that were never set, like before the first season starts
export const getCircuit = (): MobaCircuit | undefined =>
	Object.hasOwn(g, "mobaCircuit") ? g.get("mobaCircuit") : undefined;

// The circuit of any season: the current one is a game attribute, older ones are archived with that season's playoff series
export const getCircuitForSeason = async (season: number) => {
	const current = getCircuit();
	if (current && current.season === season) {
		return current;
	}
	const playoffSeries = await idb.merged.playoffSeries.get(season);
	return playoffSeries?.mobaCircuit;
};

const saveCircuit = async (circuit: MobaCircuit) => {
	await idb.cache.gameAttributes.put({ key: "mobaCircuit", value: circuit });
	g.setWithoutSavingToDB("mobaCircuit", circuit);
};

// World ranking, kept over all seasons
export const getRanking = (): MobaRanking | undefined =>
	Object.hasOwn(g, "mobaRanking") ? g.get("mobaRanking") : undefined;

const saveRanking = async (ranking: MobaRanking) => {
	await idb.cache.gameAttributes.put({ key: "mobaRanking", value: ranking });
	g.setWithoutSavingToDB("mobaRanking", ranking);
};

const teamLink = (tid: number) => {
	const info = g.get("teamInfoCache")[tid];
	if (!info) {
		return "a team";
	}
	return `<a href="${helpers.leagueUrl([
		"roster",
		`${info.abbrev}_${tid}`,
		g.get("season"),
	])}">${info.region} ${info.name}</a>`;
};

const tournamentLink = (t: Tournament, season: number = g.get("season")) =>
	`<a href="${helpers.leagueUrl(["tournament", season, t.id])}">${t.name}</a>`;

// All teams, best first: last season's circuit ranking and current team rating, mixed
const getSeedOrder = async () => {
	const teams = (await idb.cache.teams.getAll()).filter((t) => !t.disabled);

	const ovrs = new Map<number, number>();
	for (const t of teams) {
		const playersRaw = await idb.cache.players.indexGetAll(
			"playersByTid",
			t.tid,
		);
		const players = await player.formatAll(playersRaw, {
			attrs: ["value"],
			ratings: ["ovr", "pos", "ovrs"],
			season: g.get("season"),
			tid: t.tid,
			showNoStats: true,
			showRookies: true,
			fuzz: false,
		});
		ovrs.set(t.tid, team.ovr(players as any));
	}
	const byOvr = teams
		.map((t) => t.tid)
		.sort((a, b) => ovrs.get(b)! - ovrs.get(a)!);
	const ovrRank = new Map(byOvr.map((tid, i) => [tid, i]));

	// The world ranking starts from team strength, then follows results
	let ranking = getRanking();
	if (!ranking) {
		ranking = createRanking(
			teams.map((t) => ({ tid: t.tid, strength: ovrs.get(t.tid)! })),
		);
	}
	addMissingTeams(
		ranking,
		teams.map((t) => t.tid),
	);
	const activeTids = new Set(teams.map((t) => t.tid));
	ranking.teams = ranking.teams.filter((row) => activeTids.has(row.tid));
	await saveRanking(ranking);

	// Mostly the world ranking, but rosters change in the offseason
	const rankingRank = new Map(ranking.teams.map((row, i) => [row.tid, i]));
	const score = (tid: number) =>
		0.7 * (rankingRank.get(tid) ?? teams.length) + 0.3 * ovrRank.get(tid)!;
	return byOvr.toSorted((a, b) => score(a) - score(b));
};

// Pay a share of every team's salaries and expenses, and give them a share of their non prize revenue. A season has one payday per tournament period.
const payday = async (fraction: number) => {
	const salaryCap = g.get("salaryCap");
	const salaryCapFactor = salaryCap / SALARY_CAP_SCALE;

	const teamSeasons = await idb.cache.teamSeasons.indexGetAll(
		"teamSeasonsBySeasonTid",
		[[g.get("season")], [g.get("season"), "Z"]],
	);

	for (const teamSeason of teamSeasons) {
		const t = await idb.cache.teams.get(teamSeason.tid);
		if (!t || t.disabled) {
			continue;
		}

		const salaryPaid = await payContracts(t.tid, 1 / fraction);
		const expenses = {
			scouting: levelToAmount(t.budget.scouting, salaryCap) * fraction,
			coaching: levelToAmount(t.budget.coaching, salaryCap) * fraction,
			health: levelToAmount(t.budget.health, salaryCap) * fraction,
			facilities: levelToAmount(t.budget.facilities, salaryCap) * fraction,
		};

		// Same formulas as for a basketball game, see writeTeamStats
		const teamSeasonsLastThree = await idb.cache.teamSeasons.indexGetAll(
			"teamSeasonsByTidSeason",
			[
				[t.tid, g.get("season") - 2],
				[t.tid, g.get("season")],
			],
		);
		const baseAttendance = getBaseAttendance({
			hype: teamSeason.hype,
			pop: teamSeason.pop,
			playoffs: false,
		});
		let ticketPrice = t.budget.ticketPrice;
		if (t.autoTicketPrice !== false || !g.get("userTids").includes(t.tid)) {
			ticketPrice = await getAutoTicketPrice({
				hype: teamSeason.hype,
				pop: teamSeason.pop,
				stadiumCapacity: teamSeason.stadiumCapacity,
				teamSeasons: teamSeasonsLastThree,
				tid: t.tid,
			});
		}
		const attendance = await getActualAttendance({
			baseAttendance,
			randomize: false,
			stadiumCapacity: teamSeason.stadiumCapacity,
			teamSeasons: teamSeasonsLastThree,
			tid: t.tid,
			adjustedTicketPrice: ticketPrice,
		});

		const fudgeFactor = g.get("userTids").includes(t.tid)
			? helpers.bound(1 - 0.2 * g.get("difficulty"), 0.1, Infinity)
			: 1;
		const factor = REVENUE_GAMES_PER_SEASON * fraction * fudgeFactor;

		const revenues = {
			merch:
				Math.min(
					(salaryCapFactor * 4.5 * baseAttendance) / 1000,
					salaryCapFactor * 250,
				) * factor,
			sponsor:
				Math.min(
					(salaryCapFactor * 15 * baseAttendance) / 1000,
					salaryCapFactor * 600,
				) * factor,
			nationalTv: salaryCapFactor * 375 * factor,
			localTv:
				Math.min(
					(salaryCapFactor * 15 * baseAttendance) / 1000,
					salaryCapFactor * 1200,
				) * factor,
			ticket: ((ticketPrice * attendance) / 1000) * factor,
		};

		let totalRevenue = 0;
		for (const key of helpers.keys(revenues)) {
			teamSeason.revenues[key] += revenues[key];
			totalRevenue += revenues[key];
		}
		let totalExpenses = salaryPaid;
		teamSeason.expenses.salary += salaryPaid;
		for (const key of helpers.keys(expenses)) {
			teamSeason.expenses[key] += expenses[key];
			totalExpenses += expenses[key];
		}
		teamSeason.cash += totalRevenue - totalExpenses;

		await idb.cache.teamSeasons.put(teamSeason);
	}
};

const awardPrizes = async (t: Tournament) => {
	for (const placement of t.placements) {
		const teamSeason = await idb.cache.teamSeasons.indexGet(
			"teamSeasonsBySeasonTid",
			[g.get("season"), placement.tid],
		);
		if (!teamSeason) {
			continue;
		}

		teamSeason.revenues.prize =
			(teamSeason.revenues.prize ?? 0) + placement.prize;
		teamSeason.cash += placement.prize;

		// Winning brings fans, especially at the big events
		if (placement.rank === 1) {
			const hype = t.kind === "operator" ? (t.tier === 1 ? 0.03 : 0.01) : 0.08;
			teamSeason.hype = helpers.bound(teamSeason.hype + hype, 0, 1);
		}

		await idb.cache.teamSeasons.put(teamSeason);
	}
};

const processEvents = async (
	circuit: MobaCircuit,
	events: CircuitEvent[],
	conditions: Conditions,
) => {
	const userTid = g.get("userTid");

	for (const event of events) {
		if (event.type === "tournamentStarted") {
			const t = getTournament(circuit, event.tournamentId);
			const userInvited = t.invited.includes(userTid);
			const userQualifier = t.qualifierTids.includes(userTid);
			if (userInvited || userQualifier) {
				logEvent(
					{
						type: "madePlayoffs",
						text: `${teamLink(userTid)} ${
							userInvited
								? "got an invite to the"
								: "will play in the qualifier for the"
						} ${tournamentLink(t)}.`,
						showNotification: true,
						tids: [userTid],
						score: 0,
						saveToDb: false,
					},
					conditions,
				);
			}
		} else if (event.type === "tournamentDone") {
			const t = getTournament(circuit, event.tournamentId);
			await awardPrizes(t);

			const ranking = getRanking();
			if (ranking) {
				const maxPrizePool = Math.max(
					...circuit.tournaments.map((t2) => t2.prizePool),
				);
				addTournament(ranking, t, circuit.season, maxPrizePool);
				await saveRanking(ranking);
			}

			const winner = t.placements[0]?.tid;
			const userPlacement = t.placements.find((p) => p.tid === userTid);
			if (winner !== undefined && t.kind !== "ti") {
				const big = t.kind !== "operator";
				logEvent(
					{
						type: "playoffs",
						text: `${teamLink(winner)} won the ${tournamentLink(t)}${
							userPlacement && userPlacement.tid !== winner
								? `. ${teamLink(userTid)} finished ${userPlacement.place}`
								: ""
						}.`,
						showNotification: big || userPlacement !== undefined,
						tids: [winner, ...(userPlacement ? [userTid] : [])],
						score: big ? 10 : t.tier === 1 ? 5 : 0,
						saveToDb: big || t.tier === 1 || userPlacement !== undefined,
					},
					conditions,
				);
			}
		} else if (event.type === "slotDone") {
			await payday(1 / circuit.slots.length);

			const ranking = getRanking();
			if (ranking) {
				ranking.globalSlot += 1;
				updateRanking(ranking);
				await saveRanking(ranking);
			}

			// "Until end of tournament" in the play menu
			if (local.mobaPlayingUntilEndOfTournament) {
				local.mobaPlayingUntilEndOfTournament = false;
				sim.requestStop();
			}
		}
	}

	// Tell the user if their team has nothing to play in this period
	if (
		events.some((event) => event.type === "tournamentStarted") &&
		!circuitOver(circuit)
	) {
		const slotTournaments = circuit.slots[circuit.currentSlot]!.map((id) =>
			getTournament(circuit, id),
		);
		const userPlays = slotTournaments.some(
			(t) => t.invited.includes(userTid) || t.qualifierTids.includes(userTid),
		);
		if (!userPlays && g.get("userTids").length === 1) {
			logEvent(
				{
					type: "info",
					text: `${teamLink(userTid)} did not get into ${slotTournaments
						.map((t) => tournamentLink(t))
						.join(" or ")}, and will wait for the next events.`,
					showNotification: true,
					tids: [userTid],
					saveToDb: false,
				},
				conditions,
			);
		}
	}
};

const scheduleNextDay = async (circuit: MobaCircuit) => {
	const maps = scheduleDay(circuit);
	await saveCircuit(circuit);
	if (maps.length > 0) {
		await setSchedule(maps.map((map) => [map.homeTid, map.awayTid]));
	}
};

// Start of the regular season: make the calendar, invite teams and schedule the first day
const startSeason = async (conditions: Conditions) => {
	const circuit = createCircuit({
		season: g.get("season"),
		seedOrder: await getSeedOrder(),
		salaryCapFactor: g.get("salaryCap") / SALARY_CAP_SCALE,
	});
	const events = advanceCircuit(circuit);
	await saveCircuit(circuit);
	await processEvents(circuit, events, conditions);
	await scheduleNextDay(circuit);
};

// After games are played: record the results, and once the day is over, move tournaments forward and schedule the next day. If nothing gets scheduled, the circuit is over and so is the regular season.
const afterGames = async (results: GameResults[], conditions: Conditions) => {
	const circuit = getCircuit();
	if (!circuit || circuit.season !== g.get("season")) {
		return;
	}

	const maps = results.map((result) => {
		const tids: [number, number] = [result.team[0].id, result.team[1].id];
		const winnerTid =
			result.team[0].stat.pts >= result.team[1].stat.pts ? tids[0] : tids[1];
		return { tids, winnerTid };
	});
	recordResults(circuit, maps);

	const ranking = getRanking();
	if (ranking) {
		for (const map of maps) {
			updateForm(
				ranking,
				map.winnerTid,
				map.tids[0] === map.winnerTid ? map.tids[1] : map.tids[0],
			);
		}
		await saveRanking(ranking);
	}

	const schedule = await idb.cache.schedule.getAll();
	if (schedule.length > 0) {
		// Rest of today's games still to come
		await saveCircuit(circuit);
		return;
	}

	const events = advanceCircuit(circuit);
	await saveCircuit(circuit);
	await processEvents(circuit, events, conditions);
	await scheduleNextDay(circuit);
};

// Winner of The International this season, if it was played
const getChampion = () => {
	const circuit = getCircuit();
	if (circuit && circuit.season === g.get("season")) {
		return circuit.champion;
	}
};

// At the end of the season, keep a copy of the circuit with that season's playoff series, for the history pages
const archiveSeason = async () => {
	const circuit = getCircuit();
	if (!circuit || circuit.season !== g.get("season")) {
		return;
	}
	const playoffSeries = await idb.cache.playoffSeries.get(g.get("season"));
	if (playoffSeries) {
		playoffSeries.mobaCircuit = helpers.deepCopy(circuit);
		await idb.cache.playoffSeries.put(playoffSeries);
	} else {
		await idb.cache.playoffSeries.put({
			season: g.get("season"),
			currentRound: -1,
			series: [],
			mobaCircuit: helpers.deepCopy(circuit),
		});
	}
};

const isActive = () => __MOBA && g.get("phase") < PHASE.PLAYOFFS;

export default {
	afterGames,
	archiveSeason,
	getChampion,
	getCircuitForSeason,
	getRanking,
	isActive,
	startSeason,
};
