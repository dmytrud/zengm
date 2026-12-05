import type { CompositeWeights, Conf, Div } from "./types.ts";
import type { Position, RatingKey } from "./types.moba.ts";

export const POSITIONS: Position[] = ["P1", "P2", "P3", "P4", "P5"];

export const POSITION_NAMES: Record<Position, string> = {
	P1: "Carry",
	P2: "Mid",
	P3: "Offlane",
	P4: "Soft Support",
	P5: "Hard Support",
};

// One of each position plays in every game
export const POSITION_COUNTS: Record<Position, number> = {
	P1: 1,
	P2: 1,
	P3: 1,
	P4: 1,
	P5: 1,
};

// Order of ratings shown in the UI. hgt is intentionally not here, see types.moba.ts
export const RATINGS: RatingKey[] = [
	"mech",
	"spd",
	"endu",
	"farm",
	"lane",
	"awr",
	"dec",
	"tf",
	"hp",
	"vis",
	"com",
];

export const RATING_NAMES: Record<Exclude<RatingKey, "hgt">, string> = {
	mech: "Mechanics",
	spd: "Reflexes",
	endu: "Stamina",
	farm: "Farming",
	lane: "Laning",
	awr: "Map Awareness",
	dec: "Decision Making",
	tf: "Teamfighting",
	hp: "Hero Pool",
	vis: "Vision",
	com: "Communication",
};

// How much each rating matters for each position, used by ovr and pos. Weights don't need to sum to anything in particular, they get normalized.
export const POSITION_WEIGHTS: Record<
	Position,
	Partial<Record<RatingKey, number>>
> = {
	P1: {
		mech: 3,
		farm: 3,
		spd: 1.5,
		lane: 1,
		tf: 1.5,
		dec: 1,
		awr: 1,
		hp: 0.75,
		endu: 0.5,
	},
	P2: {
		mech: 3,
		lane: 2.5,
		spd: 2,
		farm: 1.5,
		dec: 1.5,
		awr: 1,
		tf: 1,
		hp: 1,
		endu: 0.5,
	},
	P3: {
		lane: 2,
		tf: 2.5,
		dec: 1.5,
		mech: 1.5,
		awr: 1.5,
		endu: 1.5,
		farm: 0.75,
		hp: 1,
		com: 0.75,
	},
	P4: {
		awr: 2,
		dec: 2,
		tf: 2,
		vis: 1.5,
		com: 1.5,
		mech: 1,
		spd: 1,
		hp: 1,
		endu: 0.5,
	},
	P5: {
		vis: 3,
		com: 2.5,
		awr: 2,
		dec: 2,
		tf: 1.5,
		lane: 1,
		hp: 1,
		endu: 0.5,
	},
};

export const COMPOSITE_WEIGHTS: CompositeWeights<RatingKey> = {
	// moba composites, used by the moba game sim and for skills
	carry: {
		ratings: ["mech", "farm", "spd"],
		weights: [1, 1.5, 0.5],
		skill: {
			label: "Fm",
			cutoff: 0.62,
		},
	},
	mechanics: {
		ratings: ["mech", "spd"],
		weights: [1.5, 1],
		skill: {
			label: "Mc",
			cutoff: 0.64,
		},
	},
	laning: {
		ratings: ["lane", "mech", "farm"],
		weights: [1.5, 0.75, 0.5],
		skill: {
			label: "L",
			cutoff: 0.62,
		},
	},
	teamfight: {
		ratings: ["tf", "dec", "spd", "mech"],
		weights: [1.5, 0.75, 0.5, 0.5],
		skill: {
			label: "Tf",
			cutoff: 0.62,
		},
	},
	macro: {
		ratings: ["dec", "awr", "com"],
		weights: [1.25, 1, 0.5],
		skill: {
			label: "Mx",
			cutoff: 0.62,
		},
	},
	support: {
		ratings: ["vis", "awr", "com"],
		weights: [1.5, 1, 1],
		skill: {
			label: "Sp",
			cutoff: 0.62,
		},
	},
	leadership: {
		ratings: ["com", "dec"],
		weights: [1.5, 0.5],
		skill: {
			label: "Ld",
			cutoff: 0.65,
		},
	},
	heroPool: {
		ratings: ["hp"],
		skill: {
			label: "Hp",
			cutoff: 0.66,
		},
	},
	consistency: {
		ratings: [50, "endu", "dec"],
		weights: [1, 1, 0.5],
	},

	// Basketball composites, mapped onto moba ratings. These are only here so the basketball game sim keeps working until the moba game sim replaces it.
	pace: {
		ratings: ["spd", "mech", "dec"],
	},
	usage: {
		ratings: ["mech", "farm", "lane", "spd"],
		weights: [1.5, 1.5, 0.5, 0.5],
	},
	dribbling: {
		ratings: ["mech", "spd"],
	},
	passing: {
		ratings: ["com", "dec", "awr"],
	},
	turnovers: {
		ratings: [50, "dec", "awr", "mech"],
		weights: [0.5, 1, 1, -1],
	},
	shootingAtRim: {
		ratings: ["mech", "farm", "tf"],
	},
	shootingLowPost: {
		ratings: ["lane", "mech", "farm"],
	},
	shootingMidRange: {
		ratings: ["mech", "farm"],
	},
	shootingThreePointer: {
		ratings: ["mech", "spd"],
	},
	shootingFT: {
		ratings: ["mech"],
	},
	rebounding: {
		ratings: ["awr", "vis", "tf"],
	},
	stealing: {
		ratings: [50, "awr", "spd"],
		weights: [1, 1, 1],
	},
	blocking: {
		ratings: ["tf", "spd", "awr"],
	},
	fouling: {
		ratings: [50, "dec", "awr"],
		weights: [3, -1, -1],
	},
	drawingFouls: {
		ratings: ["mech", "dec"],
	},
	defense: {
		ratings: ["tf", "awr", "vis", "dec"],
	},
	defenseInterior: {
		ratings: ["tf", "awr", "lane"],
	},
	defensePerimeter: {
		ratings: ["awr", "vis", "spd"],
	},
	endurance: {
		ratings: [50, "endu"],
		weights: [1, 1],
	},
	athleticism: {
		ratings: ["spd", "endu", "mech"],
	},
	jumpBall: {
		ratings: ["spd"],
	},
};

export const SKILLS: Record<string, string> = {
	Fm: "Farmer",
	Mc: "Mechanical prodigy",
	L: "Lane dominator",
	Tf: "Teamfighter",
	Mx: "Macro mind",
	Sp: "Enabler",
	Ld: "Shotcaller",
	Hp: "Deep hero pool",
};

// Stats shown in the ratings/stats popover, as [label, stat key]
export const MOBA_POPOVER_STATS: [string, string][] = [
	["M", "gp"],
	["Win%", "winp"],
	["K", "k"],
	["D", "d"],
	["A", "a"],
	["KDA", "kda"],
	["GPM", "gpm"],
	["XPM", "xpm"],
	["LH", "lh"],
];

export const PLAYER_GAME_STATS = {
	all: {
		name: "All",
		stats: [
			"k",
			"d",
			"a",
			"lh",
			"dn",
			"gpm",
			"xpm",
			"nw",
			"hd",
			"td",
			"hh",
			"obs",
			"sen",
			"stun",
		],
		sortBy: ["nw"],
	},
};

export const PLAYER_SUMMARY = {
	summary: {
		name: "Summary",
		stats: ["gp", "winp", "k", "d", "a", "kda", "lh", "gpm", "xpm", "hd"],
	},
};

export const PLAYER_STATS_TABLES = {
	regular: {
		name: "Per Map",
		stats: [
			"gp",
			"w",
			"l",
			"winp",
			"min",
			"k",
			"d",
			"a",
			"kda",
			"lh",
			"dn",
			"gpm",
			"xpm",
			"nw",
			"hd",
			"td",
			"hh",
		],
	},
	support: {
		name: "Vision and Teamfights",
		stats: ["gp", "obs", "sen", "stun", "hh", "fb", "hdm", "lhm"],
	},
	gameHighs: {
		name: "Map Highs",
		stats: [
			"gp",
			"kMax",
			"aMax",
			"lhMax",
			"nwMax",
			"gpmMax",
			"xpmMax",
			"hdMax",
			"hhMax",
		],
	},
};

export const TEAM_STATS_TABLES = {
	team: {
		name: "Team",
		stats: [
			"gp",
			"pts",
			"winp",
			"min",
			"k",
			"d",
			"a",
			"kd",
			"kpm",
			"gpm",
			"lh",
			"hd",
			"td",
			"hh",
			"obs",
			"fb",
		],
	},
	objectives: {
		name: "Objectives",
		stats: ["tw", "oppTw", "rax", "oppRax", "rosh", "oppRosh", "fb", "oppFb"],
	},
	opponent: {
		name: "Opponent",
		stats: [
			"oppK",
			"oppA",
			"oppLh",
			"oppGold",
			"oppHd",
			"oppTd",
			"oppHh",
			"oppObs",
		],
	},
};

// Esports regions instead of conferences and divisions. They don't affect the schedule, which comes from the tournament circuit.
export const DEFAULT_CONFS: [Conf, ...Conf[]] = [
	{ cid: 0, name: "Europe" },
	{ cid: 1, name: "Americas" },
	{ cid: 2, name: "Asia, Middle East and Africa" },
];

export const DEFAULT_DIVS: [Div, ...Div[]] = [
	{ did: 0, cid: 0, name: "Western Europe" },
	{ did: 1, cid: 0, name: "Eastern Europe" },
	{ did: 2, cid: 1, name: "North America" },
	{ did: 3, cid: 1, name: "South America" },
	{ did: 4, cid: 2, name: "Southeast Asia and Oceania" },
	{ did: 5, cid: 2, name: "East Asia" },
	{ did: 6, cid: 2, name: "Middle East, South Asia and Africa" },
];

// 50 teams, abbrevs from teamInfos, grouped by division
export const DEFAULT_TEAM_ABBREVS_BY_DID = [
	["AMS", "BER", "BRU", "CPH", "LIS", "LON", "MAD", "PAR", "ROM", "STO"],
	["ATH", "BEL", "IST", "KAU", "KYV", "MOS", "WAW"],
	["BOS", "CHW", "LA", "LV", "MIA", "MON", "NYC", "SEA", "SF", "TOR", "VAN"],
	["BOG", "BUE", "LIM", "MXC", "RIO", "SGO"],
	["JKT", "MLB", "MNL", "SIN", "SYD"],
	["BEI", "SEL", "TOK", "TPE"],
	["CAI", "DEL", "JNB", "LAG", "RYD", "THR", "TLV"],
];

// A moba roster is exactly one player at each position. Positions nobody on the roster plays, and players at a position someone better already plays (lowest value first).
export const getMobaRosterNeeds = <
	T extends { ratings: { pos: string }[]; value: number },
>(
	players: T[],
) => {
	const byPos = new Map<string, T[]>();
	for (const p of players) {
		const pos = p.ratings.at(-1)!.pos;
		byPos.set(pos, [...(byPos.get(pos) ?? []), p]);
	}
	const missing = POSITIONS.filter((pos) => !byPos.has(pos));
	const extra: T[] = [];
	for (const group of byPos.values()) {
		group.sort((a, b) => b.value - a.value);
		extra.push(...group.slice(1));
	}
	extra.sort((a, b) => a.value - b.value);
	return { missing, extra };
};
