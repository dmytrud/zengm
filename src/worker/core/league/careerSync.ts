import { PHASE, PLAYER } from "../../../common/constants.ts";
import type { Conditions, PlayerWithoutKey } from "../../../common/types.ts";
import { idb } from "../../db/index.ts";
import { g, helpers, local, logEvent, toUI } from "../../util/index.ts";
import setGameAttributes from "./setGameAttributes.ts";
import updateMeta from "./updateMeta.ts";

// Career mode: the user controls only his player, never a team. The AI runs every team (spectator mode), and the "user team" just follows the player, so the normal team pages (roster, schedule, finances...) show his team.

export const getCareerPids = () => {
	const careerPids = g.get("careerPids") ?? [];
	const careerPid = g.get("careerPid");
	if (careerPid !== undefined && !careerPids.includes(careerPid)) {
		return [...careerPids, careerPid];
	}
	return careerPids;
};

export const isCareerLeague = () =>
	g.get("spectator") && getCareerPids().length > 0;

export const FREE_AGENT_CHOICE_EVENT = "careerFreeAgent";

// Point the user team at the team of the followed career player
export const syncCareerTeam = async () => {
	if (!isCareerLeague()) {
		return;
	}
	const pid = g.get("careerPid");
	if (pid === undefined) {
		return;
	}
	const p = await idb.cache.players.get(pid);
	if (!p || p.tid < 0) {
		return;
	}
	const t = await idb.cache.teams.get(p.tid);
	if (!t || t.disabled) {
		return;
	}
	if (g.get("userTid") !== p.tid || g.get("userTids").length !== 1) {
		await setGameAttributes({
			userTid: p.tid,
			userTids: [p.tid],
		});
		await updateMeta();
		await toUI("realtimeUpdate", [["leagues", "playerMovement"]]);
	}
};

const freeAgencyChoiceOpenPhases = new Set<number>([
	PHASE.FREE_AGENCY,
	PHASE.PRESEASON,
	PHASE.REGULAR_SEASON,
	PHASE.AFTER_TRADE_DEADLINE,
]);

// Can the user currently sign his free agent player with a team of his choice?
export const isFreeAgencyChoiceOpen = () =>
	freeAgencyChoiceOpenPhases.has(g.get("phase"));

// Should the AI leave this player alone, so the user can pick his team from the offers? Only in the off-season - once the regular season starts, the AI can sign him like anyone else, so a player is never stuck forever.
export const careerPlayerChoosesTeam = (p: PlayerWithoutKey) => {
	if (!p.career || p.career.chooseTeam === false) {
		return false;
	}
	if (p.pid === undefined || !isCareerLeague()) {
		return false;
	}
	if (!getCareerPids().includes(p.pid)) {
		return false;
	}

	const phase = g.get("phase");
	if (phase !== PHASE.PRESEASON && phase <= PHASE.PLAYOFFS) {
		return false;
	}

	// During auto play, only wait for the user if the sim will pause for this decision
	const autoPlayUntil = local.autoPlayUntil;
	if (autoPlayUntil) {
		return (
			autoPlayUntil.careerPause?.types.includes(FREE_AGENT_CHOICE_EVENT) ??
			false
		);
	}

	return true;
};

// At the start of free agency, tell the user (and auto pause the sim) when one of his players needs to pick a team
export const careerFreeAgencyStart = async (conditions: Conditions) => {
	if (!isCareerLeague()) {
		return;
	}
	for (const pid of getCareerPids()) {
		const p = await idb.cache.players.get(pid);
		if (!p || p.tid !== PLAYER.FREE_AGENT || !careerPlayerChoosesTeam(p)) {
			continue;
		}
		await logEvent(
			{
				type: FREE_AGENT_CHOICE_EVENT,
				text: `<a href="${helpers.leagueUrl(["player", p.pid])}">${p.firstName} ${p.lastName}</a> – вільний агент. Обери його нову команду на сторінці <a href="${helpers.leagueUrl(["career"])}">Кар'єра</a>.`,
				pids: [p.pid],
				score: 20,
				showNotification: true,
				persistent: true,
			},
			conditions,
		);
	}
};
