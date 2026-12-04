import { POSITIONS } from "../../../common/constants.moba.ts";
import type { PlayerRatings } from "../../../common/types.moba.ts";
import { positionValue } from "./ovr.moba.ts";

// Best position for these ratings
const pos = (ratings: PlayerRatings): string => {
	let bestPos: string = "P1";
	let bestValue = -Infinity;
	for (const position of POSITIONS) {
		const value = positionValue(ratings, position);
		if (value > bestValue) {
			bestValue = value;
			bestPos = position;
		}
	}

	return bestPos;
};

export default pos;
