import { POSITION_WEIGHTS } from "../../../common/constants.moba.ts";
import type { Position, RatingKey } from "../../../common/types.moba.ts";
import { helpers } from "../../util/index.ts";

// Weighted average of the ratings that matter for a position
export const positionValue = (
	ratings: Record<RatingKey, number>,
	pos: Position,
) => {
	let sum = 0;
	let sumWeights = 0;
	for (const [key, weight] of helpers.entries(POSITION_WEIGHTS[pos])) {
		sum += weight! * ratings[key];
		sumWeights += weight!;
	}
	return sum / sumWeights;
};

const ovr = (
	ratings: Record<RatingKey, number> & { pos?: string },
	pos?: string,
): number => {
	const position = (pos ?? ratings.pos ?? "P1") as Position;
	const value = positionValue(ratings, position);

	// Stretch the scale so it looks like other ZenGM games, where an average player is around 45-50 and stars are 65+
	const val = Math.round(45 + 1.1 * (value - 47));

	return helpers.bound(val, 0, 100);
};

export default ovr;
