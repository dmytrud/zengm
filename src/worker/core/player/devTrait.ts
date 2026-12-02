import { PLAYER } from "../../../common/constants.ts";
import type { PlayerDev, PlayerDevTrait } from "../../../common/types.ts";
import { gauss, uniform } from "../../../common/random.ts";
import { g, helpers } from "../../util/index.ts";

// Share of players with each hidden development trait
const TRAIT_PROBS: [PlayerDevTrait, number][] = [
	["bust", 0.2],
	["talent", 0.15],
	["normal", 0.65],
];

const genOffset = (trait: PlayerDevTrait) => {
	if (trait === "bust") {
		return -uniform(8, 18);
	}
	if (trait === "talent") {
		return uniform(3, 11);
	}
	return uniform(-6, 0);
};

export const genDevWithTrait = (trait: PlayerDevTrait): PlayerDev => {
	return {
		trait,
		offset: genOffset(trait),
		potFuzz: helpers.bound(gauss(0, 5), -10, 10),
		injuryProne: genInjuryProne(),
	};
};

// Most players are close to average, a few are "iron men" and a few are always hurt
const genInjuryProne = () => {
	const r = Math.random();
	if (r < 0.1) {
		return uniform(0.4, 0.7);
	}
	if (r > 0.88) {
		return uniform(1.5, 2.2);
	}
	return uniform(0.85, 1.15);
};

export const genDev = (): PlayerDev => {
	const rand = Math.random();
	let cumsum = 0;
	let trait: PlayerDevTrait = "normal";
	for (const [t, prob] of TRAIT_PROBS) {
		cumsum += prob;
		if (rand < cumsum) {
			trait = t;
			break;
		}
	}

	return genDevWithTrait(trait);
};

// Make sure the player has a dev profile, and fix pot once he is no longer a draft prospect. Returns the dev profile.
export const ensureDev = (p: {
	dev?: PlayerDev;
	tid: number;
	ratings: { pot: number }[];
}): PlayerDev => {
	if (!p.dev) {
		p.dev = genDev();
	}

	if (p.dev.injuryProne === undefined) {
		p.dev.injuryProne = genInjuryProne();
	}

	if (p.dev.pot === undefined && p.tid !== PLAYER.UNDRAFTED) {
		const pot = p.ratings.at(-1)?.pot;
		if (pot !== undefined && pot > 0) {
			p.dev.pot = pot;
		}
	}

	return p.dev;
};

// The real (hidden) ceiling that development pulls the player towards. undefined means no pot is known yet, so use the default development formula.
export const getCeiling = (dev: PlayerDev, currentPot: number) => {
	const pot = dev.pot ?? currentPot;
	if (!(pot > 0)) {
		return;
	}
	return helpers.bound(pot + dev.offset, 0, 100);
};

const potIsHidden = () => {
	// Same conditions as fuzz: show everything in God Mode or multi team mode
	if (
		(Object.hasOwn(g, "userTids") && g.get("userTids").length > 1) ||
		(Object.hasOwn(g, "godMode") && g.get("godMode"))
	) {
		return false;
	}
	return true;
};

// Draft prospects only show an approximate pot, rounded to the nearest 5 and with scouting error
export const getDisplayPot = (
	p: { dev?: PlayerDev; tid: number },
	pot: number,
) => {
	if (
		__SPORT !== "basketball" ||
		p.tid !== PLAYER.UNDRAFTED ||
		!p.dev ||
		!potIsHidden()
	) {
		return pot;
	}

	return helpers.bound(Math.round((pot + p.dev.potFuzz) / 5) * 5, 0, 100);
};
