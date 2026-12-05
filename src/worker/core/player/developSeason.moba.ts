import { helpers } from "../../util/index.ts";
import type {
	PlayerRatings,
	Position,
	RatingKey,
} from "../../../common/types.moba.ts";
import { POSITIONS } from "../../../common/constants.moba.ts";
import { coachingEffect } from "../../../common/budgetLevels.ts";
import { uniform, realGauss } from "../../../common/random.ts";
import {
	getCareerZone,
	TRAIT_REVEAL_AGE,
	type CareerZone,
	type MobaDevProfile,
	type MobaTrait,
} from "../../../common/mobaDevelopment.ts";
import ovr, { positionValue } from "./ovr.moba.ts";

type DevRatingKey = Exclude<RatingKey, "hgt">;

const DEV_RATINGS: DevRatingKey[] = [
	"mech",
	"spd",
	"endu",
	"farm",
	"lane",
	"hp",
	"awr",
	"dec",
	"tf",
	"vis",
	"com",
];

// Reflexes peak early, game knowledge keeps improving and fades slowly
const reflexRatings = new Set<DevRatingKey>(["mech", "spd"]);
const iqRatings = new Set<DevRatingKey>(["awr", "dec", "tf", "vis", "com"]);

// How each kind of rating moves compared to the player's overall change in each zone. The total change is kept the same, this only changes which ratings it comes from.
const ZONE_SHAPE: Record<CareerZone, { reflex: number; iq: number }> = {
	growth: { reflex: 1, iq: -0.5 },
	peak: { reflex: -0.5, iq: 0.5 },
	decline: { reflex: -2, iq: 1.5 },
	veteran: { reflex: -3, iq: 2 },
};

const TRAIT_GROWTH: Record<MobaTrait, number> = {
	bust: 0.55,
	normal: 1,
	gem: 1.35,
};

const getPosition = (ratings: PlayerRatings) =>
	(POSITIONS.includes(ratings.pos as Position)
		? ratings.pos
		: "P1") as Position;

export const randomTrait = (): MobaTrait => {
	const r = Math.random();
	if (r < 0.12) {
		return "bust";
	}
	if (r < 0.24) {
		return "gem";
	}
	return "normal";
};

// Scouts see ceilBase. Busts really have a lower ceiling, gems a higher one.
export const makeDevProfile = ({
	tal,
	currentOvr,
	age,
	trait = randomTrait(),
}: {
	tal: number;
	currentOvr: number;
	age: number;
	trait?: MobaTrait;
}): MobaDevProfile => {
	const ceilBase = helpers.bound(
		Math.round(Math.max(currentOvr + 2, 46 + 27 * tal + realGauss(0, 4))),
		35,
		95,
	);
	let ceil = ceilBase;
	if (trait === "bust") {
		ceil -= helpers.bound(realGauss(12, 3), 6, 20);
	} else if (trait === "gem") {
		ceil += helpers.bound(realGauss(8, 3), 4, 14);
	}
	ceil = helpers.bound(Math.round(Math.max(ceil, currentOvr)), 30, 100);

	return {
		tal: helpers.bound(tal, 0, 1),
		ceil,
		ceilBase,
		trait,
		traitShown: age >= TRAIT_REVEAL_AGE,
	};
};

// Players from leagues created before this existed don't have a profile yet
const ensureProfile = (ratings: PlayerRatings, age: number) => {
	if (ratings.ceil === undefined || ratings.tal === undefined) {
		Object.assign(
			ratings,
			makeDevProfile({
				tal: helpers.bound(realGauss(0.5, 0.22), 0, 1),
				currentOvr: ovr(ratings, getPosition(ratings)),
				age,
			}),
		);
	}
	return ratings as PlayerRatings & MobaDevProfile;
};

// How much ovr should change this season
const getOvrChange = (
	ratings: PlayerRatings & MobaDevProfile,
	zone: CareerZone,
	currentOvr: number,
) => {
	const gap = ratings.ceil - currentOvr;
	const growth = TRAIT_GROWTH[ratings.trait];

	if (zone === "growth") {
		// Talented players close most of the gap to their ceiling every season, untalented ones only a bit
		const rate = (0.05 + 0.45 * ratings.tal) * growth * uniform(0.6, 1.3);
		return (gap > 0 ? gap * rate : 0) + realGauss(0, 1.5);
	}

	if (zone === "peak") {
		// Late bloomers can still get a bit closer to their ceiling
		const rate = 0.15 * ratings.tal * growth;
		return (gap > 0 ? gap * rate : 0) + realGauss(0, 1.5);
	}

	if (zone === "decline") {
		return -uniform(0.5, 2.5) + realGauss(0, 1);
	}

	return -uniform(2, 4.5) + realGauss(0, 1);
};

const developSeason = (
	ratings: PlayerRatings,
	age: number,
	coachingLevel: number,
) => {
	const profile = ensureProfile(ratings, age);
	const position = getPosition(ratings);
	const zone = getCareerZone(age);

	// Reveal the hidden trait at some point in the growth zone, and for sure once it's over
	if (!profile.traitShown && (age >= TRAIT_REVEAL_AGE || Math.random() < 0.2)) {
		profile.traitShown = true;
	}

	const currentOvr = ovr(ratings, position);
	let ovrChange = getOvrChange(profile, zone, currentOvr);
	ovrChange *= 1 + (ovrChange > 0 ? 1 : -1) * coachingEffect(coachingLevel);

	// Can't go past the real ceiling
	if (currentOvr + ovrChange > profile.ceil && ovrChange > 0) {
		ovrChange = Math.max(0, profile.ceil - currentOvr) + realGauss(0, 0.5);
	}

	// ovr is 45 + 1.1 * (weighted average - 47), so this is the change in the weighted average
	const targetValueChange = ovrChange / 1.1;
	const valueBefore = positionValue(ratings, position);

	// Change each rating with some noise and the zone's shape...
	const shape = ZONE_SHAPE[zone];
	const newRatings = { ...ratings };
	for (const key of DEV_RATINGS) {
		let extra = 0;
		if (reflexRatings.has(key)) {
			extra = shape.reflex;
		} else if (iqRatings.has(key)) {
			extra = shape.iq;
		}
		newRatings[key] = helpers.bound(
			ratings[key] +
				targetValueChange * uniform(0.5, 1.5) +
				extra +
				realGauss(0, 1.5),
			0,
			100,
		);
	}

	// ...then shift them so the overall change is the planned one. Ratings with more room to move take more of the shift, so stars don't pile up at 100. Round at the end so there is no bias from rounding.
	for (let iteration = 0; iteration < 3; iteration++) {
		const needed =
			targetValueChange - (positionValue(newRatings, position) - valueBefore);
		if (Math.abs(needed) < 0.05) {
			break;
		}
		const room = (key: DevRatingKey) =>
			needed > 0 ? 100 - newRatings[key] : newRatings[key];
		const meanRoom =
			DEV_RATINGS.reduce((sum, key) => sum + room(key), 0) / DEV_RATINGS.length;
		if (meanRoom <= 0) {
			break;
		}
		for (const key of DEV_RATINGS) {
			newRatings[key] = helpers.bound(
				newRatings[key] + (needed * room(key)) / meanRoom,
				0,
				100,
			);
		}
	}
	for (const key of DEV_RATINGS) {
		ratings[key] = Math.round(newRatings[key]);
	}
};

// What scouts think a player can become. Hides the trait until it's revealed.
export const mobaPot = (ratings: PlayerRatings, age: number) => {
	const currentOvr = ovr(ratings, getPosition(ratings));
	if (age >= 26 || ratings.ceil === undefined) {
		return currentOvr;
	}
	const ceiling = ratings.traitShown ? ratings.ceil : ratings.ceilBase!;
	return helpers.bound(Math.max(currentOvr, ceiling), 0, 100);
};

export default developSeason;
