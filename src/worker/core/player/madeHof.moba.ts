import { g } from "../../util/index.ts";
import type { PlayerWithoutKey } from "../../../common/types.ts";

// Hall of Fame for moba: titles, awards and seasons as one of the best players
const AWARD_POINTS: Record<string, number> = {
	"Most Valuable Player": 4,
	"Won Championship": 3,
	"First Team All-League": 2,
	"Second Team All-League": 1,
	"Rookie of the Year": 0.5,
};

const madeHof = (p: PlayerWithoutKey): boolean => {
	let points = 0;
	for (const award of p.awards ?? []) {
		points += (award.type ? AWARD_POINTS[award.type] : undefined) ?? 0;
	}

	// Seasons at a star level
	for (const ratings of p.ratings) {
		if (ratings.ovr >= 70) {
			points += 1;
		}
	}

	return points >= 12 * g.get("hofFactor");
};

export default madeHof;
