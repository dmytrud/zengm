import type { CareerTrainingFocus } from "../../../common/types.ts";
import type {
	PlayerRatings,
	RatingKey,
} from "../../../common/types.basketball.ts";
import { uniform } from "../../../common/random.ts";
import limitRating from "./limitRating.ts";

// Ratings that improve faster with each training focus in career mode
export const TRAINING_FOCUS_RATINGS: Record<
	Exclude<CareerTrainingFocus, "balanced">,
	RatingKey[]
> = {
	shooting: ["fg", "tp", "ft"],
	inside: ["ins", "dnk", "reb", "stre"],
	playmaking: ["drb", "pss", "oiq"],
	defense: ["diq", "reb", "jmp"],
	athleticism: ["spd", "jmp", "endu", "stre"],
};

const ALL_KEYS: RatingKey[] = [
	"stre",
	"spd",
	"jmp",
	"endu",
	"ins",
	"dnk",
	"ft",
	"fg",
	"tp",
	"oiq",
	"diq",
	"drb",
	"pss",
	"reb",
];

// Small extra growth in the focused ratings, paid for with slightly less growth elsewhere. The effect fades with age.
export const applyTrainingFocus = (
	ratings: PlayerRatings,
	age: number,
	focus: CareerTrainingFocus,
) => {
	if (focus === "balanced" || age > 33) {
		return;
	}

	const ageFactor = age <= 25 ? 1 : age <= 29 ? 0.6 : 0.3;
	const focusKeys = TRAINING_FOCUS_RATINGS[focus];

	for (const key of ALL_KEYS) {
		if (focusKeys.includes(key)) {
			ratings[key] = limitRating(ratings[key] + uniform(1, 3) * ageFactor);
		} else {
			ratings[key] = limitRating(ratings[key] - uniform(0, 0.8) * ageFactor);
		}
	}
};
