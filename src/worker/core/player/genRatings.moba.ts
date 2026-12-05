import genFuzz from "./genFuzz.ts";
import heightToRating from "./heightToRating.ts";
import limitRating from "./limitRating.ts";
import { helpers } from "../../util/index.ts";
import { POSITIONS, POSITION_WEIGHTS } from "../../../common/constants.moba.ts";
import type { PlayerRatings, RatingKey } from "../../../common/types.moba.ts";
import { choice, realGauss } from "../../../common/random.ts";
import { makeDevProfile } from "./developSeason.moba.ts";
import ovr from "./ovr.moba.ts";

// Ratings that come from raw talent vs ratings that come from experience
const talentRatings = new Set<RatingKey>(["mech", "spd", "farm", "lane"]);
const iqRatings = new Set<RatingKey>(["awr", "dec", "tf", "vis", "com"]);

const genRatings = (
	season: number,
	scoutingLevel: number,
): {
	heightInInches: number;
	ratings: PlayerRatings;
} => {
	// Esports players are normal sized people. Height doesn't matter in the game, it's just for the bio.
	const heightInInches = Math.round(realGauss(70, 3));
	const hgt = heightToRating(heightInInches);

	// Pick the role this player is best suited for, and boost the ratings that matter for it
	const archetype = choice(POSITIONS);
	const archetypeWeights = POSITION_WEIGHTS[archetype];
	const maxWeight = Math.max(...Object.values(archetypeWeights));

	// Young players are raw. Mechanics can already be good, game knowledge comes later.
	const rawRatings: Record<Exclude<RatingKey, "hgt">, number> = {
		mech: 40,
		spd: 45,
		endu: 35,
		farm: 36,
		lane: 34,
		awr: 26,
		dec: 24,
		tf: 28,
		hp: 30,
		vis: 26,
		com: 28,
	};

	// Correlation across ratings, so there are some elite players, but talent and game IQ are independent so some are elite in only one
	const factorTalent = helpers.bound(realGauss(1, 0.2), 0.2, 1.25);
	const factorIq = helpers.bound(realGauss(1, 0.2), 0.2, 1.25);
	const factorOther = helpers.bound(realGauss(1, 0.2), 0.2, 1.25);

	for (const key of helpers.keys(rawRatings)) {
		let factor = factorOther;
		if (talentRatings.has(key)) {
			factor = factorTalent;
		} else if (iqRatings.has(key)) {
			factor = factorIq;
		}

		// Up to +40% for the most important ratings for this role
		const archetypeFactor =
			1 + 0.4 * ((archetypeWeights[key] ?? 0) / maxWeight);

		rawRatings[key] = limitRating(
			factor * archetypeFactor * realGauss(rawRatings[key], 4),
		);
	}

	const ratings: PlayerRatings = {
		...rawRatings,
		hgt,
		fuzz: genFuzz(scoutingLevel),
		ovr: 0,
		pos: archetype,
		pot: 0,
		season,
		skills: [],
	};

	// Talent mostly comes from the same factors as the ratings, so a good young player is usually also a talented one, but not always
	const tal = helpers.bound(
		(0.4 * factorTalent + 0.3 * factorIq + 0.3 * factorOther - 0.75) / 0.5 +
			realGauss(0, 0.12),
		0,
		1,
	);
	Object.assign(
		ratings,
		makeDevProfile({
			tal,
			currentOvr: ovr(ratings, archetype),
			// New players are generated as teenagers, before the trait is known
			age: 0,
		}),
	);

	return {
		heightInInches,
		ratings,
	};
};

export default genRatings;
