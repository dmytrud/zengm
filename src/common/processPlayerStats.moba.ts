import { helpers } from "./helpers.ts";
import type { PlayerStatsToProcess, PlayerStatType } from "./types.ts";

// Not divided by games played in per game stats
const straightThrough = new Set([
	"gp",
	"gs",
	"w",
	"jerseyNumber",
	"season",
	"yearsWithTeam",
]);

type StatFunction = {
	process: (
		ps: PlayerStatsToProcess,
		bornYear: number | undefined,
	) => number | undefined;
	// Divide by games played for per game stats
	scale: boolean;
};

export const statFunctions = {
	kda: {
		process: (ps) => (ps.k + ps.a) / Math.max(1, ps.d),
		scale: false,
	},
	gpm: {
		process: (ps) => helpers.ratio(ps.gold, ps.min),
		scale: false,
	},
	xpm: {
		process: (ps) => helpers.ratio(ps.xp, ps.min),
		scale: false,
	},
	lhm: {
		process: (ps) => helpers.ratio(ps.lh, ps.min),
		scale: false,
	},
	hdm: {
		process: (ps) => helpers.ratio(ps.hd, ps.min),
		scale: false,
	},
	winp: {
		process: (ps) => helpers.percentage(ps.w, ps.gp),
		scale: false,
	},
	l: {
		process: (ps) => ps.gp - ps.w,
		scale: false,
	},
	// Map length
	min: {
		process: (ps) => ps.min,
		scale: true,
	},
	age: {
		process: (ps, bornYear) => {
			if (bornYear === undefined) {
				throw new Error(
					"You must supply bornYear to processStats if you want age",
				);
			}
			return ps.season - bornYear;
		},
		scale: false,
	},
} satisfies Record<string, StatFunction>;

export const processStats = (
	ps: PlayerStatsToProcess,
	stats: Iterable<string>,
	statType: PlayerStatType = "totals",
	bornYear?: number,
	keepWithNoStats?: boolean,
) => {
	const row: any = {};
	const fillWithZeros = Object.keys(ps).length <= 2 && keepWithNoStats;
	const statFunctions2 = statFunctions as Record<string, StatFunction>;

	for (const stat of stats) {
		let scale = true;
		if (straightThrough.has(stat) || stat.endsWith("Max")) {
			row[stat] = ps[stat];
			scale = false;
		} else if (statFunctions2[stat]) {
			row[stat] = statFunctions2[stat].process(ps, bornYear);
			scale = statFunctions2[stat].scale;
		} else {
			row[stat] = ps[stat];
		}

		if (scale && row[stat] !== undefined && statType !== "totals") {
			row[stat] = ps.gp > 0 ? row[stat] / ps.gp : 0;
		}

		if (
			fillWithZeros &&
			(row[stat] === undefined || Number.isNaN(row[stat])) &&
			stat !== "jerseyNumber"
		) {
			row[stat] = 0;
		}
		if (Number.isNaN(row[stat])) {
			row[stat] = undefined;
		}
	}

	row.playoffs = ps.playoffs;
	if (ps.hasTot) {
		row.hasTot = ps.hasTot;
	}
	return row;
};
