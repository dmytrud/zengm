import limitRating from "./limitRating.ts";
import { helpers } from "../../util/index.ts";
import type {
	PlayerRatings,
	RatingKey,
} from "../../../common/types.basketball.ts";
import { coachingEffect } from "../../../common/budgetLevels.ts";
import { uniform, realGauss } from "../../../common/random.ts";
import ovr from "./ovr.basketball.ts";

type RatingFormula = {
	ageModifier: (age: number) => number;
	changeLimits: (age: number) => [number, number];
};

const shootingFormula: RatingFormula = {
	ageModifier: (age: number) => {
		// Reverse most of the age-related decline in calcBaseChange
		if (age <= 27) {
			return 0;
		}

		if (age <= 29) {
			return 0.5;
		}

		if (age <= 31) {
			return 1.5;
		}

		return 2;
	},
	changeLimits: () => [-3, 13],
};
const iqFormula: RatingFormula = {
	ageModifier: (age: number) => {
		if (age <= 21) {
			return 4;
		}

		if (age <= 23) {
			return 3;
		}

		// Reverse most of the age-related decline in calcBaseChange
		if (age <= 27) {
			return 0;
		}

		if (age <= 29) {
			return 0.5;
		}

		if (age <= 31) {
			return 1.5;
		}

		return 2;
	},
	changeLimits: (age) => {
		if (age >= 24) {
			return [-3, 9];
		}

		// For 19: [-3, 32]
		// For 23: [-3, 12]
		return [-3, 7 + 5 * (24 - age)];
	},
};
const ratingsFormulas: Record<Exclude<RatingKey, "hgt">, RatingFormula> = {
	stre: {
		ageModifier: () => 0,
		changeLimits: () => [-Infinity, Infinity],
	},
	spd: {
		ageModifier: (age: number) => {
			if (age <= 27) {
				return 0;
			}

			if (age <= 30) {
				return -2;
			}

			if (age <= 35) {
				return -3;
			}

			if (age <= 40) {
				return -4;
			}

			return -8;
		},
		changeLimits: () => [-12, 2],
	},
	jmp: {
		ageModifier: (age: number) => {
			if (age <= 26) {
				return 0;
			}

			if (age <= 30) {
				return -3;
			}

			if (age <= 35) {
				return -4;
			}

			if (age <= 40) {
				return -5;
			}

			return -10;
		},
		changeLimits: () => [-12, 2],
	},
	endu: {
		ageModifier: (age: number) => {
			if (age <= 23) {
				return uniform(0, 9);
			}

			if (age <= 30) {
				return 0;
			}

			if (age <= 35) {
				return -2;
			}

			if (age <= 40) {
				return -4;
			}

			return -8;
		},
		changeLimits: () => [-11, 19],
	},
	dnk: {
		ageModifier: (age: number) => {
			// Like shootingFormula, except for old players
			if (age <= 27) {
				return 0;
			}

			return 0.5;
		},
		changeLimits: () => [-3, 13],
	},
	ins: shootingFormula,
	ft: shootingFormula,
	fg: shootingFormula,
	tp: shootingFormula,
	oiq: iqFormula,
	diq: iqFormula,
	drb: {
		ageModifier: shootingFormula.ageModifier,
		changeLimits: () => [-2, 5],
	},
	pss: {
		ageModifier: shootingFormula.ageModifier,
		changeLimits: () => [-2, 5],
	},
	reb: {
		ageModifier: shootingFormula.ageModifier,
		changeLimits: () => [-2, 5],
	},
};

// Cached for performance, since developSeason is called a lot in monteCarloPot
const ratingsFormulasEntries = helpers.entries(ratingsFormulas);

// Development pulled towards the player's hidden ceiling. Young players mostly grow (with randomness), and growth slows down as they approach their ceiling.
const calcBaseChangeCeiling = (
	age: number,
	coachingLevel: number,
	currentOvr: number,
	ceiling: number,
): number => {
	const gap = ceiling - currentOvr;

	let val: number;
	if (gap > 0) {
		let k;
		if (age <= 21) {
			k = 0.3;
		} else if (age <= 24) {
			k = 0.22;
		} else {
			k = 0.12;
		}
		val = Math.min(gap * k, 12);
	} else {
		// Already above ceiling - slight regression
		val = gap * 0.1;
	}

	// Noise - sometimes a big jump, sometimes a lost season
	if (age <= 23) {
		val += helpers.bound(realGauss(0, 3), -5, 8);
	} else {
		val += helpers.bound(realGauss(0, 2), -3, 4);
	}

	val *= 1 + (val > 0 ? 1 : -1) * coachingEffect(coachingLevel);

	return val;
};

const calcBaseChange = (age: number, coachingLevel: number): number => {
	let val: number;

	if (age <= 21) {
		val = 2;
	} else if (age <= 25) {
		val = 1;
	} else if (age <= 27) {
		val = 0;
	} else if (age <= 29) {
		val = -1;
	} else if (age <= 31) {
		val = -2;
	} else if (age <= 34) {
		val = -3;
	} else if (age <= 40) {
		val = -4;
	} else if (age <= 43) {
		val = -5;
	} else {
		val = -6;
	}

	// Noise
	if (age <= 23) {
		val += helpers.bound(realGauss(0, 5), -4, 20);
	} else if (age <= 25) {
		val += helpers.bound(realGauss(0, 5), -4, 10);
	} else {
		val += helpers.bound(realGauss(0, 3), -2, 4);
	}

	val *= 1 + (val > 0 ? 1 : -1) * coachingEffect(coachingLevel);

	return val;
};

export type DevSeasonType =
	| "normal"
	| "stagnation"
	| "breakout"
	| "setback"
	| "ageless"
	| "sharpDecline";

// Some seasons are very different from what's expected, in either direction
const rollSeasonType = (age: number): DevSeasonType => {
	const r = Math.random();
	if (age <= 27) {
		if (r < 0.12) {
			return "stagnation";
		}
		if (r < 0.19) {
			return "breakout";
		}
		if (r < 0.27) {
			return "setback";
		}
		return "normal";
	}

	if (r < 0.12) {
		return "ageless";
	}
	if (r < 0.22) {
		return "sharpDecline";
	}
	return "normal";
};

const developSeason = (
	ratings: PlayerRatings,
	age: number,
	coachingLevel: number,
	ceiling?: number,
) => {
	// In young players, height can sometimes increase
	if (age <= 21) {
		const heightRand = Math.random();

		if (heightRand > 0.99 && age <= 20 && ratings.hgt <= 99) {
			ratings.hgt += 1;
		}

		if (heightRand > 0.999 && ratings.hgt <= 99) {
			ratings.hgt += 1;
		}
	}

	// Players 27 and younger develop towards their ceiling, older players decline like normal
	let baseChange =
		ceiling !== undefined && age <= 27
			? calcBaseChangeCeiling(age, coachingLevel, ovr(ratings), ceiling)
			: calcBaseChange(age, coachingLevel);

	// Random type of season, only for real development (not pot estimation)
	let seasonType: DevSeasonType = "normal";
	let ageModScale = 1;
	if (ceiling !== undefined) {
		seasonType = rollSeasonType(age);
		if (seasonType === "stagnation") {
			baseChange = 0.1 * baseChange + realGauss(0, 0.5);
			ageModScale = 0.2;
		} else if (seasonType === "breakout") {
			baseChange += uniform(3, 8);
		} else if (seasonType === "setback") {
			baseChange -= uniform(2, 5);
			ageModScale = 0.5;
		} else if (seasonType === "ageless") {
			baseChange = Math.max(baseChange, 0) * 0.3;
			ageModScale = 0;
		} else if (seasonType === "sharpDecline") {
			baseChange -= uniform(2, 5);
		}
	}

	for (const [key, formula] of ratingsFormulasEntries) {
		const ageModifier = formula.ageModifier(age) * ageModScale;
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

	return seasonType;
};

export default developSeason;
