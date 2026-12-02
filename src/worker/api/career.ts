import { PHASE, PLAYER } from "../../common/constants.ts";
import type { Conditions } from "../../common/types.ts";
import { league, player } from "../core/index.ts";
import { startAutoPlay } from "../core/league/autoPlay.ts";
import { idb } from "../db/index.ts";
import { g, helpers, logEvent, toUI } from "../util/index.ts";

export type CareerPos = "PG" | "SG" | "SF" | "PF" | "C";
export type CareerTalent = "low" | "medium" | "high" | "top";

// Positions from pos.basketball.ts that count as each of the 5 main positions
const POS_MATCHES: Record<CareerPos, string[]> = {
	PG: ["PG"],
	SG: ["SG", "G"],
	SF: ["SF", "GF"],
	PF: ["PF", "F"],
	C: ["C", "FC"],
};

// Range of (true) pot for each talent level
const TALENT_POT: Record<CareerTalent, [number, number]> = {
	low: [40, 47],
	medium: [47, 55],
	high: [55, 63],
	top: [63, 101],
};

const MAX_CANDIDATES = 3000;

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

	const season = g.get("season");
	const draftYear = g.get("phase") < PHASE.DRAFT ? season : season + 1;
	const age = g.get("draftAges")[0] - (draftYear - season);
	const scoutingLevel = 1;

	const name = await player.name();
	const [minPot, maxPot] = TALENT_POT[talent];
	const targetPot = Math.min((minPot + maxPot) / 2, 75);
	const posMatches = POS_MATCHES[pos];

	// Generate random prospects until one matches the requested position and talent. If none matches, use the closest one.
	let best: ReturnType<typeof player.generate> | undefined;
	let bestScore = Infinity;
	for (let i = 0; i < MAX_CANDIDATES; i++) {
		const p = player.generate(
			PLAYER.UNDRAFTED,
			age,
			draftYear,
			false,
			scoutingLevel,
			name,
		);
		await player.develop(p, 0);

		const r = p.ratings.at(-1)!;
		const posOk = posMatches.includes(r.pos);
		const potOk = r.pot >= minPot && r.pot < maxPot;
		if (posOk && potOk) {
			best = p;
			break;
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

	const p = best;
	if (firstName.trim() !== "") {
		p.firstName = firstName.trim();
	}
	if (lastName.trim() !== "") {
		p.lastName = lastName.trim();
	}
	p.watch = 1;

	await idb.cache.players.add(p);
	const pid = (p as any).pid as number;
	await player.updateValues(p);

	await league.setGameAttributes({ careerPid: pid });

	logEvent(
		{
			type: "info",
			text: `Розпочато кар'єру: <a href="${helpers.leagueUrl(["player", pid])}">${p.firstName} ${p.lastName}</a>, проспект драфту ${draftYear}.`,
			showNotification: true,
			saveToDb: false,
		},
		conditions,
	);

	await toUI("realtimeUpdate", [["playerMovement", "watchList"]]);

	return pid;
};

const followPlayer = async (pid: number) => {
	const p = await idb.merged.players.get(pid);
	if (!p) {
		throw new Error("Invalid pid");
	}
	await league.setGameAttributes({ careerPid: pid });
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

const stopCareer = async () => {
	await league.setGameAttributes({ careerPid: undefined });
	await toUI("realtimeUpdate", [["playerMovement"]]);
};

// Auto play one season, or until the career player retires
const sim = async (
	{ type }: { type: "season" | "career" },
	conditions: Conditions,
) => {
	const pid = g.get("careerPid");
	if (pid === undefined) {
		return;
	}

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

	const p = await idb.merged.players.get(pid);
	if (!p || p.tid === PLAYER.RETIRED) {
		return;
	}

	const season = g.get("season");
	void startAutoPlay(
		type === "season" ? season + 1 : season + 100,
		PHASE.PRESEASON,
		conditions,
		pid,
	);
};

const career = {
	createPlayer,
	followPlayer,
	stopCareer,
	sim,
};

export default career;
