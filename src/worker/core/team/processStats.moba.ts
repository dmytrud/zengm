import { helpers } from "../../util/index.ts";
import type {
	TeamStatAttr,
	TeamStatType,
	TeamStats,
} from "../../../common/types.ts";

// Per map averages, except for these
const notScaled = new Set(["gp", "winp", "gpm", "kpm", "kd"]);

const processStats = (
	ts: TeamStats,
	stats: Readonly<TeamStatAttr[]>,
	playoffs: boolean,
	statType: TeamStatType,
) => {
	const row: any = {};

	if (ts.gp > 0) {
		for (const stat of stats as readonly string[]) {
			if (stat === "winp") {
				row[stat] = helpers.percentage(ts.pts, ts.gp);
			} else if (stat === "gpm") {
				row[stat] = helpers.ratio(ts.gold, ts.min);
			} else if (stat === "kpm") {
				row[stat] = helpers.ratio(ts.k, ts.min);
			} else if (stat === "kd") {
				row[stat] = helpers.ratio(ts.k, ts.d);
			} else {
				row[stat] = ts[stat as TeamStatAttr];
			}
			if (
				!notScaled.has(stat) &&
				statType !== "totals" &&
				row[stat] !== undefined
			) {
				row[stat] /= ts.gp;
			}
		}
	} else {
		for (const stat of stats) {
			row[stat] = stat === "gp" ? 0 : undefined;
		}
	}

	row.playoffs = playoffs;
	return row;
};

export default processStats;
