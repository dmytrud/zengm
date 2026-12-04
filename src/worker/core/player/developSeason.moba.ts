import limitRating from "./limitRating.ts";
import { helpers } from "../../util/index.ts";
import type { PlayerRatings, RatingKey } from "../../../common/types.moba.ts";
import { coachingEffect } from "../../../common/budgetLevels.ts";
import { uniform, realGauss } from "../../../common/random.ts";

type RatingFormula = {
	ageModifier: (age: number) => number;
	changeLimits: (age: number) => [number, number];
};

// Reflexes and mechanics peak early, like in real esports
const reflexFormula: RatingFormula = {
	ageModifier: (age) => {
		if (age <= 22) {
			return 1;
		}
		if (age <= 25) {
			return 0;
		}
		if (age <= 28) {
			return -2;
		}
		if (age <= 32) {
			return -3;
		}
		return -5;
	},
	changeLimits: () => [-10, 8],
};

// Game knowledge keeps improving for a long time, and declines slowly
const iqFormula: RatingFormula = {
	ageModifier: (age) => {
		if (age <= 20) {
			return 1.5;
		}
		if (age <= 23) {
			return 1;
		}
		if (age <= 27) {
			return 0.5;
		}
		if (age <= 31) {
			return 1.5;
		}
		return 2;
	},
	changeLimits: (age) => (age <= 22 ? [-3, 14] : [-3, 8]),
};

const skillFormula: RatingFormula = {
	ageModifier: (age) => {
		if (age <= 25) {
			return 0;
		}
		if (age <= 29) {
			return 0.5;
		}
		return 1;
	},
	changeLimits: () => [-4, 10],
};

const ratingsFormulas: Record<Exclude<RatingKey, "hgt">, RatingFormula> = {
	mech: reflexFormula,
	spd: {
		ageModifier: (age) => reflexFormula.ageModifier(age) - (age >= 26 ? 1 : 0),
		changeLimits: () => [-10, 5],
	},
	endu: {
		ageModifier: (age) => {
			if (age <= 21) {
				return uniform(0, 5);
			}
			if (age <= 28) {
				return 0;
			}
			return -2;
		},
		changeLimits: () => [-8, 12],
	},
	farm: skillFormula,
	lane: skillFormula,
	hp: skillFormula,
	awr: iqFormula,
	dec: iqFormula,
	tf: iqFormula,
	vis: iqFormula,
	com: iqFormula,
};

const ratingsFormulasEntries = helpers.entries(ratingsFormulas);

// Esports careers are short: fast growth as a teenager, peak around 21-25, decline from the late 20s
const calcBaseChange = (age: number, coachingLevel: number): number => {
	let val: number;

	if (age <= 19) {
		val = 2;
	} else if (age <= 22) {
		val = 1;
	} else if (age <= 25) {
		val = 0;
	} else if (age <= 27) {
		val = -1;
	} else if (age <= 30) {
		val = -2;
	} else if (age <= 33) {
		val = -3;
	} else {
		val = -5;
	}

	// Noise
	if (age <= 21) {
		val += helpers.bound(realGauss(0, 5), -4, 12);
	} else if (age <= 24) {
		val += helpers.bound(realGauss(0, 5), -4, 10);
	} else {
		val += helpers.bound(realGauss(0, 3), -2, 4);
	}

	val *= 1 + (val > 0 ? 1 : -1) * coachingEffect(coachingLevel);

	return val;
};

const developSeason = (
	ratings: PlayerRatings,
	age: number,
	coachingLevel: number,
) => {
	const baseChange = calcBaseChange(age, coachingLevel);

	for (const [key, formula] of ratingsFormulasEntries) {
		const ageModifier = formula.ageModifier(age);
		const changeLimits = formula.changeLimits(age);

		ratings[key] = limitRating(
			ratings[key] +
				helpers.bound(
					(baseChange + ageModifier) * uniform(0.4, 1.4),
					changeLimits[0],
					changeLimits[1],
				),
		);
	}
};

export default developSeason;
