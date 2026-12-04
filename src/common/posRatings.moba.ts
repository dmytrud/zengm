import { POSITION_WEIGHTS } from "./constants.moba.ts";
import type { Position, RatingKey } from "./types.moba.ts";

// The ratings that matter most for a role
const posRatings = (pos: string): RatingKey[] => {
	const weights = POSITION_WEIGHTS[pos as Position];
	if (!weights) {
		return [];
	}

	return (Object.entries(weights) as [RatingKey, number][])
		.filter(([, weight]) => weight >= 1.5)
		.map(([rating]) => rating);
};

export default posRatings;
