import { PHASE, PLAYER, RATINGS } from "../../common/constants.ts";
import type {
	CareerTrainingFocus,
	Conditions,
	MoodTrait,
	Player,
	PlayerWithoutKey,
} from "../../common/types.ts";
import { choice, randInt, shuffle, uniformSeed } from "../../common/random.ts";
import { game, league, player, team } from "../core/index.ts";
import { cleanupAutoPlay, startAutoPlay } from "../core/league/autoPlay.ts";
import {
	addRelative,
	getRelatives,
	getSuffix,
	hasRelative,
	parseLastName,
} from "../core/player/addRelatives.ts";
import { genDevWithTrait } from "../core/player/devTrait.ts";
import { idb } from "../db/index.ts";
import {
	g,
	helpers,
	local,
	logEvent,
	sim as simUtil,
	toUI,
	updatePlayMenu,
} from "../util/index.ts";
import { generateFace } from "../util/face.ts";
import isUntradable from "../core/trade/isUntradable.ts";
import makeItWork from "../core/trade/makeItWork.ts";
import processTrade from "../core/trade/processTrade.ts";
import summary from "../core/trade/summary.ts";
import { ValueChangeCalculator } from "../core/team/ValueChangeCalculator.ts";
import {
	FREE_AGENT_CHOICE_EVENT,
	getCareerPids,
	isFreeAgencyChoiceOpen,
	syncCareerTeam,
} from "../core/league/careerSync.ts";
import { getContractDemand } from "../core/contract/index.ts";

export type CareerPos = "PG" | "SG" | "SF" | "PF" | "C";
export type CareerTalent = "low" | "medium" | "high" | "top";
export type CareerSimType =
	| "day"
	| "week"
	| "untilPlayoffs"
	| "untilDraft"
	| "untilFreeAgency"
	| "season"
	| "seasons"
	| "career"
	| "allCareers";

export const DEFAULT_PAUSE_TYPES = [
	"trade",
	"freeAgent",
	"reSigned",
	"release",
	"award",
	FREE_AGENT_CHOICE_EVENT,
];

// Positions from pos.basketball.ts that count as each of the 5 main positions
const POS_MATCHES: Record<CareerPos, string[]> = {
	PG: ["PG"],
	SG: ["SG", "G"],
	SF: ["SF", "GF"],
	PF: ["PF", "F"],
	C: ["C", "FC"],
};

const posToCareerPos = (pos: string): CareerPos => {
	for (const [careerPos, matches] of Object.entries(POS_MATCHES)) {
		if (matches.includes(pos)) {
			return careerPos as CareerPos;
		}
	}
	return "SF";
};

// Range of (true) pot for each talent level
const TALENT_POT: Record<CareerTalent, [number, number]> = {
	low: [40, 47],
	medium: [47, 55],
	high: [55, 63],
	top: [63, 101],
};

const TALENTS: CareerTalent[] = ["low", "medium", "high", "top"];

const MAX_CANDIDATES = 3000;

export { getCareerPids };

const addCareerPid = async (pid: number) => {
	const careerPids = getCareerPids();
	await league.setGameAttributes({
		careerPid: pid,
		careerPids: careerPids.includes(pid) ? careerPids : [...careerPids, pid],
	});
};

const getDraftInfo = () => {
	const season = g.get("season");
	const draftYear = g.get("phase") < PHASE.DRAFT ? season : season + 1;
	const age = g.get("draftAges")[0] - (draftYear - season);
	return { age, draftYear };
};

// Generate random prospects until one matches the requested position and talent. If none matches, use the closest one.
const genProspect = async (pos: CareerPos, talent: CareerTalent) => {
	const { age, draftYear } = getDraftInfo();
	const name = await player.name();
	const [minPot, maxPot] = TALENT_POT[talent];
	const targetPot = Math.min((minPot + maxPot) / 2, 75);
	const posMatches = POS_MATCHES[pos];

	let best: PlayerWithoutKey | undefined;
	let bestScore = Infinity;
	for (let i = 0; i < MAX_CANDIDATES; i++) {
		const p = player.generate(PLAYER.UNDRAFTED, age, draftYear, false, 1, name);
		await player.develop(p, 0);

		const r = p.ratings.at(-1)!;
		const posOk = posMatches.includes(r.pos);
		const potOk = r.pot >= minPot && r.pot < maxPot;
		if (posOk && potOk) {
			return p;
		}

		const score = (posOk ? 0 : 1000) + Math.abs(r.pot - targetPot);
		if (score < bestScore) {
			best = p;
			bestScore = score;
		}
	}

	if (!best) {
		throw new Error("Could not generate player");
	}
	return best;
};

const saveNewCareerPlayer = async (p: PlayerWithoutKey) => {
	p.watch = 1;
	await idb.cache.players.add(p);
	const p2 = p as Player;
	await player.updateValues(p2);
	await addCareerPid(p2.pid);
	return p2;
};

const createPlayer = async (
	{
		firstName,
		lastName,
		pos,
		talent,
	}: {
		firstName: string;
		lastName: string;
		pos: CareerPos;
		talent: CareerTalent;
	},
	conditions: Conditions,
) => {
	if (__SPORT !== "basketball") {
		throw new Error("Career mode is only available in basketball");
	}

	const p = await genProspect(pos, talent);
	if (firstName.trim() !== "") {
		p.firstName = firstName.trim();
	}
	if (lastName.trim() !== "") {
		p.lastName = lastName.trim();
	}
	p.career = { generation: 1 };

	const p2 = await saveNewCareerPlayer(p);

	logEvent(
		{
			type: "info",
			text: `Розпочато кар'єру: <a href="${helpers.leagueUrl(["player", p2.pid])}">${p2.firstName} ${p2.lastName}</a>, проспект драфту ${p2.draft.year}.`,
			showNotification: true,
			saveToDb: false,
		},
		conditions,
	);

	await toUI("realtimeUpdate", [["playerMovement", "watchList"]]);

	return p2.pid;
};

// Continue the dynasty with a son of a career player, who inherits some of his traits
const createDescendant = async (
	{ parentPid, firstName }: { parentPid: number; firstName: string },
	conditions: Conditions,
) => {
	if (__SPORT !== "basketball") {
		throw new Error("Career mode is only available in basketball");
	}

	const parent = await idb.merged.players.get(parentPid);
	if (!parent) {
		throw new Error("Invalid pid");
	}

	// Talent depends on the parent's peak, with some randomness
	const peakRatings = parent.ratings.reduce((best, r) =>
		r.ovr > best.ovr ? r : best,
	);
	let talentIndex =
		peakRatings.ovr >= 65
			? 3
			: peakRatings.ovr >= 55
				? 2
				: peakRatings.ovr >= 47
					? 1
					: 0;
	const r = Math.random();
	if (r < 0.3) {
		talentIndex -= 1;
	} else if (r > 0.85) {
		talentIndex += 1;
	}
	const talent = TALENTS[helpers.bound(talentIndex, 0, TALENTS.length - 1)]!;

	// Usually a similar position
	const parentPos = posToCareerPos(peakRatings.pos);
	const pos: CareerPos =
		Math.random() < 0.6
			? parentPos
			: choice(["PG", "SG", "SF", "PF", "C"] as CareerPos[]);

	const p = await genProspect(pos, talent);
	const ratings = p.ratings[0] as any;

	// Inherited physical tools and skills
	ratings.hgt = helpers.bound(
		Math.round((ratings.hgt + peakRatings.hgt) / 2 + randInt(-3, 3)),
		0,
		100,
	);
	p.hgt = Math.round((p.hgt + parent.hgt) / 2 + randInt(-1, 1));
	for (const key of RATINGS) {
		if (key === "hgt") {
			continue;
		}
		const parentValue = (peakRatings as any)[key] as number;
		ratings[key] = helpers.bound(
			Math.round(
				ratings[key] + helpers.bound(0.25 * (parentValue - 50), -6, 8),
			),
			0,
			100,
		);
	}

	// Inherited hidden development trait and personality, sometimes
	if (parent.dev && Math.random() < 0.4) {
		p.dev = genDevWithTrait(parent.dev.trait);
	}
	if (Math.random() < 0.5) {
		p.moodTraits = [...parent.moodTraits];
	}

	// Recompute ovr/pot after the changes
	await player.develop(p, 0);

	// Name and family
	const [parentLastName, parentSuffixNumber] = parseLastName(parent.lastName);
	if (firstName.trim() !== "") {
		p.firstName = firstName.trim();
		p.lastName = parentLastName;
	} else if (!hasRelative(parent, "son")) {
		const suffixNumber =
			typeof parentSuffixNumber === "number" ? parentSuffixNumber + 1 : 2;
		p.firstName = parent.firstName;
		p.lastName = `${parentLastName} ${getSuffix(suffixNumber)}`;
		if (parentSuffixNumber === undefined) {
			parent.lastName += " Sr.";
		}
	} else {
		p.lastName = parentLastName;
	}
	p.born.loc = parent.born.loc;
	p.college =
		parent.college !== "" && Math.random() < 0.5 ? parent.college : p.college;
	if (!parent.imgURL) {
		p.face = generateFace({ relative: parent.face });
	}
	p.career = { generation: (parent.career?.generation ?? 1) + 1 };

	const p2 = await saveNewCareerPlayer(p);

	if (hasRelative(parent, "son")) {
		const brothers = await getRelatives(parent, "son");
		for (const brother of brothers) {
			addRelative(brother, {
				type: "brother",
				pid: p2.pid,
				name: `${p2.firstName} ${p2.lastName}`,
			});
			addRelative(p2, {
				type: "brother",
				pid: brother.pid,
				name: `${brother.firstName} ${brother.lastName}`,
			});
		}
		await idb.cache.players.putAll(brothers);
	}
	addRelative(p2, {
		type: "father",
		pid: parent.pid,
		name: `${parent.firstName} ${parent.lastName}`,
	});
	addRelative(parent, {
		type: "son",
		pid: p2.pid,
		name: `${p2.firstName} ${p2.lastName}`,
	});
	await idb.cache.players.put(p2);
	await idb.cache.players.put(parent);

	logEvent(
		{
			type: "info",
			text: `Династія продовжується: <a href="${helpers.leagueUrl(["player", p2.pid])}">${p2.firstName} ${p2.lastName}</a>, син ${parent.firstName} ${parent.lastName}, проспект драфту ${p2.draft.year}.`,
			showNotification: true,
			saveToDb: false,
		},
		conditions,
	);

	await toUI("realtimeUpdate", [["playerMovement", "watchList"]]);

	return p2.pid;
};

const followPlayer = async (pid: number) => {
	const p = await idb.merged.players.get(pid);
	if (!p) {
		throw new Error("Invalid pid");
	}
	await addCareerPid(pid);
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

// Switch which career player is shown
const selectPlayer = async (pid: number | undefined) => {
	await league.setGameAttributes({ careerPid: pid });
	await syncCareerTeam();
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

// Stop following a player. The player stays in the league.
const removePlayer = async (pid: number) => {
	const careerPids = getCareerPids().filter((pid2) => pid2 !== pid);
	const careerPid = g.get("careerPid");
	await league.setGameAttributes({
		careerPids,
		careerPid: careerPid === pid ? careerPids.at(-1) : careerPid,
	});
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

const getCareerPlayer = async (pid: number) => {
	const p = await idb.cache.players.get(pid);
	if (!p) {
		throw new Error("Invalid pid");
	}
	return p;
};

const saveCareerPlayer = async (p: Player) => {
	await idb.cache.players.put(p);
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

const setFocus = async ({
	pid,
	focus,
}: {
	pid: number;
	focus: CareerTrainingFocus;
}) => {
	const p = await getCareerPlayer(pid);
	p.career = { ...p.career, focus };
	await saveCareerPlayer(p);
};

const setNoRetire = async ({
	pid,
	noRetire,
}: {
	pid: number;
	noRetire: boolean;
}) => {
	const p = await getCareerPlayer(pid);
	p.career = { ...p.career, noRetire };
	await saveCareerPlayer(p);
};

const setChooseTeam = async ({
	pid,
	chooseTeam,
}: {
	pid: number;
	chooseTeam: boolean;
}) => {
	const p = await getCareerPlayer(pid);
	p.career = { ...p.career, chooseTeam };
	await saveCareerPlayer(p);
};

export type CareerOffer = {
	tid: number;
	region: string;
	name: string;
	abbrev: string;
	amount: number;
	exp: number;
	asking: number;
	willing: boolean;
	role: string;
	rosterSize: number;
	won: number;
	lost: number;
	strategy: string;
	current: boolean;
};

// Contract offers from AI teams that want the player. The amount depends on how much he wants to play there (mood) and how much cap space the team has.
export const getCareerOffers = async (p: Player) => {
	const open = isFreeAgencyChoiceOpen();
	if (p.tid !== PLAYER.FREE_AGENT || !open) {
		return { open, offers: [] as CareerOffer[] };
	}

	const salaryCap = g.get("salaryCap");
	const salaryCapType = g.get("salaryCapType");
	const minContract = g.get("minContract");
	const maxRosterSize = g.get("maxRosterSize");
	const season = g.get("season");
	const demand = getContractDemand(p);
	const lastTid = p.stats.findLast((row) => row.tid >= 0)?.tid;

	const valueChangeCalculator = new ValueChangeCalculator();
	const offers: CareerOffer[] = [];
	for (const t of await idb.cache.teams.getAll()) {
		if (t.disabled) {
			continue;
		}
		const roster = await idb.cache.players.indexGetAll("playersByTid", t.tid);
		const values = roster.map((p2) => p2.value).sort((a, b) => b - a);
		if (roster.length >= maxRosterSize && p.value <= (values.at(-1) ?? 0)) {
			// No room, and he's not better than anyone they could cut
			continue;
		}

		const dv = await valueChangeCalculator.evaluate({
			tid: t.tid,
			pidsAdd: [p.pid],
			pidsRemove: [],
			dpidsAdd: [],
			dpidsRemove: [],
			tradingPartnerTid: undefined,
		});
		const age = season - p.born.year;
		let campInvite = false;
		if (dv <= 0) {
			// Not really wanted, but some teams with open roster spots invite young players to training camp on a minimum contract
			const prob = age <= 23 ? 0.25 : age <= 27 ? 0.12 : 0.05;
			if (
				roster.length >= maxRosterSize ||
				uniformSeed(p.pid * 31 + t.tid * 7 + season) >= prob
			) {
				continue;
			}
			campInvite = true;
		}

		const mood = await player.moodInfo(p, t.tid);
		const asking = mood.contractAmount;
		const payroll = await team.getPayroll(t.tid);
		let amount = campInvite ? minContract : asking;
		if (
			!campInvite &&
			salaryCapType !== "none" &&
			payroll + amount > salaryCap
		) {
			// Over the cap, so they can only offer what fits, or a minimum contract
			const room = salaryCap - payroll;
			if (salaryCapType === "hard" && room < minContract) {
				continue;
			}
			amount = Math.max(minContract, helpers.roundContract(room));
		}

		const rank = values.filter((value) => value > p.value).length;
		const role = campInvite
			? "Тренувальний табір"
			: rank < 2
				? "Зірка команди"
				: rank < 5
					? "Стартер"
					: rank < 8
						? "Ротація"
						: "Лавка";

		const teamSeason = await idb.cache.teamSeasons.indexGet(
			"teamSeasonsByTidSeason",
			[t.tid, season],
		);

		offers.push({
			tid: t.tid,
			region: t.region,
			name: t.name,
			abbrev: t.abbrev,
			amount,
			exp: campInvite
				? g.get("phase") > PHASE.PLAYOFFS
					? season + 1
					: season
				: demand.exp,
			asking,
			willing: mood.willing,
			role,
			rosterSize: roster.length,
			won: teamSeason?.won ?? 0,
			lost: teamSeason?.lost ?? 0,
			strategy: t.strategy,
			current: t.tid === lastTid,
		});
	}

	offers.sort((a, b) => b.amount - a.amount);

	return { open, offers };
};

// The player signs with the team of the user's choice
const signWithTeam = async (
	{ pid, tid }: { pid: number; tid: number },
	conditions: Conditions,
) => {
	const p = await getCareerPlayer(pid);
	const { offers } = await getCareerOffers(p);
	const offer = offers.find((offer2) => offer2.tid === tid);
	if (!offer) {
		logEvent(
			{
				type: "error",
				text: "Ця команда більше не робить пропозицію.",
				showNotification: true,
				saveToDb: false,
			},
			conditions,
		);
		return;
	}

	await player.sign(
		p,
		tid,
		{ amount: offer.amount, exp: offer.exp },
		g.get("phase"),
	);
	await idb.cache.players.put(p);
	await team.rosterAutoSort(tid);
	await syncCareerTeam();
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

// Priorities in contract negotiations - these are the mood traits used by the game when players pick teams
const setPriorities = async ({
	pid,
	traits,
}: {
	pid: number;
	traits: MoodTrait[];
}) => {
	const p = await getCareerPlayer(pid);
	p.moodTraits = traits.slice(0, 2);
	await saveCareerPlayer(p);
	await player.updateValues(p);
};

const setPauseTypes = async (types: string[]) => {
	await league.setGameAttributes({ careerPauseTypes: types });
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

const retireNow = async (pid: number, conditions: Conditions) => {
	const p = await getCareerPlayer(pid);
	if (p.tid === PLAYER.RETIRED || p.tid === PLAYER.UNDRAFTED) {
		return;
	}
	await player.retire(p, conditions);
	await idb.cache.players.put(p);
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

// The player asks his team to trade him. Try to find a deal with another team that makes sense for both teams.
const requestTrade = async (pid: number, conditions: Conditions) => {
	const notify = (text: string, type: "info" | "error" = "info") => {
		logEvent(
			{
				type,
				text,
				showNotification: true,
				saveToDb: false,
			},
			conditions,
		);
	};

	const p = await getCareerPlayer(pid);
	const phase = g.get("phase");
	if (
		p.tid < 0 ||
		phase === PHASE.PLAYOFFS ||
		phase === PHASE.AFTER_TRADE_DEADLINE ||
		phase === PHASE.DRAFT ||
		phase < PHASE.PRESEASON
	) {
		notify("Зараз обміни неможливі.", "error");
		return false;
	}

	const untradable = isUntradable(p);
	if (untradable.untradable) {
		notify(`Обмін неможливий: ${untradable.untradableMsg}`, "error");
		return false;
	}

	const teams = (await idb.cache.teams.getAll()).filter(
		(t) => !t.disabled && t.tid !== p.tid,
	);
	const valueChangeCalculator = new ValueChangeCalculator();

	const shuffledTeams = [...teams];
	shuffle(shuffledTeams);
	for (const t of shuffledTeams) {
		const teams0 = [
			{
				dpids: [],
				dpidsExcluded: [],
				pids: [p.pid],
				pidsExcluded: [],
				tid: p.tid,
			},
			{
				dpids: [],
				dpidsExcluded: [],
				pids: [],
				pidsExcluded: [],
				tid: t.tid,
			},
		] as Parameters<typeof makeItWork>[0];

		const result = await makeItWork(teams0, {
			holdUserConstant: false,
			maxAssetsToAdd: 5,
			valueChangeCalculator,
		});
		if (!result || !result[0].pids.includes(p.pid)) {
			continue;
		}
		if (result[1].pids.length === 0 && result[1].dpids.length === 0) {
			continue;
		}

		const tradeSummary = await summary(result);
		if (tradeSummary.warning) {
			continue;
		}

		await processTrade(result, undefined);
		await syncCareerTeam();
		await toUI("realtimeUpdate", [["playerMovement"]]);
		return true;
	}

	notify(
		"Жодна команда не погодилась на обмін. Спробуйте пізніше або піднімайте рейтинг гравця.",
		"error",
	);
	return false;
};

const getActiveCareerPids = async () => {
	const active = [];
	for (const pid of getCareerPids()) {
		const p = await idb.merged.players.get(pid);
		if (p && p.tid !== PLAYER.RETIRED) {
			active.push(pid);
		}
	}
	return active;
};

const sim = async (
	{ type, numSeasons = 1 }: { type: CareerSimType; numSeasons?: number },
	conditions: Conditions,
) => {
	if (g.get("gameOver")) {
		logEvent(
			{
				type: "error",
				text: "Неможливо симулювати, поки вас звільнено з посади GM.",
				showNotification: true,
				saveToDb: false,
			},
			conditions,
		);
		return;
	}

	const activePids = await getActiveCareerPids();
	const careerPid = g.get("careerPid");

	const season = g.get("season");
	const phase = g.get("phase");

	// Next time the given phase is reached
	const nextPhase = (target: number) =>
		phase < target
			? { season, phase: target }
			: { season: season + 1, phase: target };

	let stopOnRetirePids: number[] | undefined;
	let target: { season: number; phase: number };
	if (type === "day" || type === "week") {
		if (
			phase !== PHASE.REGULAR_SEASON &&
			phase !== PHASE.AFTER_TRADE_DEADLINE &&
			phase !== PHASE.PLAYOFFS
		) {
			// No games now, so just go to the next phase
			target = nextPhase(phase + 1);
		} else {
			game.play(type === "day" ? 1 : 7, conditions);
			return;
		}
	} else if (type === "untilPlayoffs") {
		target = nextPhase(PHASE.PLAYOFFS);
	} else if (type === "untilDraft") {
		target = nextPhase(PHASE.DRAFT);
	} else if (type === "untilFreeAgency") {
		target = nextPhase(PHASE.FREE_AGENCY);
	} else if (type === "season") {
		target = { season: season + 1, phase: PHASE.PRESEASON };
	} else if (type === "seasons") {
		target = {
			season: season + helpers.bound(Math.round(numSeasons), 1, 50),
			phase: PHASE.PRESEASON,
		};
	} else if (type === "career") {
		if (careerPid === undefined || !activePids.includes(careerPid)) {
			return;
		}
		stopOnRetirePids = [careerPid];
		target = { season: season + 100, phase: PHASE.PRESEASON };
	} else {
		if (activePids.length === 0) {
			return;
		}
		stopOnRetirePids = activePids;
		target = { season: season + 100, phase: PHASE.PRESEASON };
	}

	void startAutoPlay(
		target.season,
		target.phase as any,
		conditions,
		stopOnRetirePids,
	);

	// Auto pause when something important happens to one of the career players
	const pauseTypes = g.get("careerPauseTypes") ?? DEFAULT_PAUSE_TYPES;
	if (local.autoPlayUntil && pauseTypes.length > 0 && activePids.length > 0) {
		local.autoPlayUntil.careerPause = {
			pids: activePids,
			types: pauseTypes,
			onPause: () => {
				cleanupAutoPlay();
				void updatePlayMenu();
				simUtil.requestStop();
			},
		};
	}
};

const career = {
	createDescendant,
	createPlayer,
	followPlayer,
	removePlayer,
	requestTrade,
	retireNow,
	selectPlayer,
	setFocus,
	setNoRetire,
	setPauseTypes,
	setChooseTeam,
	setPriorities,
	signWithTeam,
	sim,
};

export default career;
