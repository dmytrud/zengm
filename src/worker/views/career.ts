import { PHASE, PLAYER, RATINGS } from "../../common/constants.ts";
import {
	DEFAULT_PAUSE_TYPES,
	getCareerOffers,
	getCareerPids,
} from "../api/career.ts";
import { orderBy } from "../../common/utils.ts";
import { formatPlayerAwardName } from "../../common/awards.ts";
import { player } from "../core/index.ts";
import { idb } from "../db/index.ts";
import { defineView } from "../util/defineView.ts";
import { formatEventText } from "../util/formatEventText.ts";
import { g, helpers } from "../util/index.ts";
import { getCareerDetails } from "./careerDetails.ts";

const STATS = [
	"gp",
	"gs",
	"min",
	"pts",
	"trb",
	"ast",
	"stl",
	"blk",
	"fgp",
	"tpp",
	"ftp",
	"per",
	"ewa",
	"ws",
	"ws48",
] as const;

// Prospects and young players that can be followed in career mode
const getCandidates = async () => {
	const players = await idb.cache.players.indexGetAll("playersByTid", [
		PLAYER.UNDRAFTED,
		Infinity,
	]);
	const season = g.get("season");
	const candidates = players
		.filter((p) => {
			if (p.tid === PLAYER.UNDRAFTED) {
				return true;
			}
			return season - p.born.year <= 22;
		})
		.map((p) => {
			const r = p.ratings.at(-1)!;
			return {
				pid: p.pid,
				name: `${p.firstName} ${p.lastName}`,
				age: (p.tid === PLAYER.UNDRAFTED ? p.draft.year : season) - p.born.year,
				pos: r.pos,
				ovr: player.fuzzRating(r.ovr, r.fuzz),
				pot: player.getDisplayPot(p, player.fuzzRating(r.pot, r.fuzz)),
				prospect: p.tid === PLAYER.UNDRAFTED,
				draftYear: p.draft.year,
				abbrev: p.tid >= 0 ? (g.get("teamInfoCache")[p.tid]?.abbrev ?? "") : "",
				valueFuzz: p.valueFuzz,
			};
		});

	return orderBy(candidates, "valueFuzz", "desc").slice(0, 150);
};

// All players followed in career mode, for switching between them
const getCareerPlayers = async () => {
	const players = [];
	const season = g.get("season");
	for (const pid of getCareerPids()) {
		const p = await idb.merged.players.get(pid);
		if (!p) {
			continue;
		}
		const r = p.ratings.at(-1)!;
		const retired = p.tid === PLAYER.RETIRED;
		let status;
		if (retired) {
			status = `На пенсії (${p.retiredYear})`;
		} else if (p.tid === PLAYER.UNDRAFTED) {
			status = `Проспект ${p.draft.year}`;
		} else if (p.tid === PLAYER.FREE_AGENT) {
			status = "Вільний агент";
		} else {
			status = g.get("teamInfoCache")[p.tid]?.abbrev ?? "";
		}
		players.push({
			pid,
			name: `${p.firstName} ${p.lastName}`,
			age: (retired ? p.retiredYear : season) - p.born.year,
			pos: r.pos,
			ovr: player.fuzzRating(r.ovr, r.fuzz),
			peakOvr: Math.max(...p.ratings.map((row) => row.ovr)),
			retired,
			status,
			generation: p.career?.generation ?? 1,
			hof: !!p.hof,
		});
	}
	return players;
};

export default defineView({
	id: "career",
	load: async () => {
		const careerPid = g.get("careerPid");
		const season = g.get("season");
		const phase = g.get("phase");
		const basketball = __SPORT === "basketball";

		const pRaw =
			careerPid !== undefined
				? await idb.merged.players.get(careerPid)
				: undefined;

		const common = {
			basketball,
			candidates: basketball ? await getCandidates() : [],
			careerPlayers: await getCareerPlayers(),
			gameOver: g.get("gameOver"),
			pauseTypes: g.get("careerPauseTypes") ?? DEFAULT_PAUSE_TYPES,
			phase,
			season,
		};

		if (!pRaw) {
			return {
				...common,
				p: undefined,
			};
		}

		const formatOptions = {
			attrs: [
				"pid",
				"firstName",
				"lastName",
				"age",
				"born",
				"college",
				"hgt",
				"weight",
				"tid",
				"draft",
				"injury",
				"contract",
				"awards",
				"jerseyNumber",
				"hof",
				"retiredYear",
				"diedYear",
				"injuries",
				"statsTids",
				"face",
				"imgURL",
				"value",
			],
			ratings: ["season", "age", "ovr", "pot", "pos", "skills", ...RATINGS],
			stats: ["season", "tid", "abbrev", "age", ...STATS],
			showNoStats: true,
			showRookies: true,
			showRetired: true,
			fuzz: true,
		} as const;
		const abbrevs = await player.loadAbbrevs(formatOptions);
		const p = player.createFormatter(formatOptions, abbrevs)(pRaw);
		if (!p) {
			throw new Error("Could not format player");
		}

		const playoffOptions = {
			...formatOptions,
			attrs: ["pid"],
			ratings: [],
			seasonType: "playoffs",
		} as const;
		const playoffAbbrevs = await player.loadAbbrevs(playoffOptions);
		const pPlayoffs = player.createFormatter(
			playoffOptions,
			playoffAbbrevs,
		)(pRaw);

		// Timeline of everything that happened in the player's career
		const eventsAll = orderBy(
			[
				...(await idb.merged.events.getAll({ pid: pRaw.pid })),
				...(pRaw.draft.dpid !== undefined
					? await idb.merged.events.getAll({ dpid: pRaw.draft.dpid })
					: []),
			],
			"eid",
			"asc",
		);
		const events = [];
		const seenEids = new Set<number>();
		for (const event of eventsAll) {
			if (event.eid !== undefined) {
				if (seenEids.has(event.eid)) {
					continue;
				}
				seenEids.add(event.eid);
			}
			// "healed" events just add noise, and injuries are listed separately
			if (
				event.type === undefined ||
				event.text === undefined ||
				event.type === "healed"
			) {
				continue;
			}
			events.push({
				eid: event.eid,
				season: event.season,
				type: event.type,
				text: helpers.correctLinkLid(
					g.get("lid"),
					await formatEventText(event),
				),
			});
		}

		// Award counts, for the summary
		const awardCounts: Record<string, number> = {};
		for (const award of pRaw.awards) {
			const type = formatPlayerAwardName(award as any);
			awardCounts[type] = (awardCounts[type] ?? 0) + 1;
		}

		const contracts = pRaw.contracts.map((c) => {
			const total = c.amounts.reduce((sum, amount) => sum + amount, 0);
			return {
				type: c.type,
				start: c.start,
				exp: c.start + c.amounts.length - 1,
				avg: c.amounts.length > 0 ? total / c.amounts.length : 0,
				total,
			};
		});

		const teamsPlayedFor = Array.from(new Set(pRaw.statsTids))
			.filter((tid) => tid >= 0)
			.map((tid) => {
				const t = g.get("teamInfoCache")[tid];
				return {
					tid,
					abbrev: t?.abbrev ?? "???",
					name: t ? `${t.region} ${t.name}` : "???",
				};
			});

		const peakOvr = Math.max(...p.ratings.map((r) => r.ovr));
		const retired = pRaw.tid === PLAYER.RETIRED;

		const t = pRaw.tid >= 0 ? g.get("teamInfoCache")[pRaw.tid] : undefined;

		const details = await getCareerDetails(pRaw);

		// Family tree in career mode
		const family = pRaw.relatives.map((relative) => ({
			pid: relative.pid,
			name: relative.name,
			type: relative.type,
		}));

		return {
			...common,
			p: {
				...p,
				careerStatsPlayoffs: pPlayoffs?.careerStatsPlayoffs,
				statsPlayoffs: pPlayoffs?.stats ?? [],
			},
			awardCounts,
			contracts,
			details,
			events,
			peakOvr,
			retired,
			teamName: t ? `${t.region} ${t.name}` : undefined,
			teamsPlayedFor,
			// Only revealed once the career is over
			devTrait: retired ? pRaw.dev?.trait : undefined,
			injuryProne: retired ? pRaw.dev?.injuryProne : undefined,
			family,
			history: pRaw.career?.history ?? [],
			settings: {
				focus: pRaw.career?.focus ?? "balanced",
				noRetire: pRaw.career?.noRetire ?? false,
				chooseTeam: pRaw.career?.chooseTeam ?? true,
				generation: pRaw.career?.generation ?? 1,
				moodTraits: pRaw.moodTraits,
			},
			canRequestTrade:
				pRaw.tid >= 0 &&
				phase >= PHASE.PRESEASON &&
				phase !== PHASE.PLAYOFFS &&
				phase !== PHASE.AFTER_TRADE_DEADLINE &&
				phase !== PHASE.DRAFT,
			freeAgency: retired ? undefined : await getCareerOffers(pRaw),
			stats: STATS,
			ratingKeys: RATINGS,
			phase,
			season,
		};
	},
});
