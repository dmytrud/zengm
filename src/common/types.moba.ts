// Types for the moba (5v5 esports) variant, which is built on top of the basketball code

// hgt is kept only because generic code expects it (it maps to the player's height in the bio, and is not shown as a rating). spd is shown as "Reflexes" and endu as "Stamina".
export type RatingKey =
	| "awr"
	| "com"
	| "dec"
	| "endu"
	| "farm"
	| "hgt"
	| "hp"
	| "lane"
	| "mech"
	| "spd"
	| "tf"
	| "vis";

export type PlayerRatings = Record<RatingKey, number> & {
	fuzz: number;
	injuryIndex?: number;
	locked?: boolean;
	ovr: number;
	pos: string;
	pot: number;
	season: number;
	skills: string[];
};

// Pos1 Carry, Pos2 Mid, Pos3 Offlane, Pos4 Soft Support, Pos5 Hard Support
export type Position = "P1" | "P2" | "P3" | "P4" | "P5";
