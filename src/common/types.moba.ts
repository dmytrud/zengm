// Types for the moba (5v5 esports) variant, which is built on top of the basketball code

import type { MobaDevProfile } from "./mobaDevelopment.ts";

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
} & Partial<MobaDevProfile>;

// Pos1 Carry, Pos2 Mid, Pos3 Offlane, Pos4 Soft Support, Pos5 Hard Support
export type Position = "P1" | "P2" | "P3" | "P4" | "P5";

// Stats of the moba game sim, and the ones derived from them
type MobaPlayerStatKey =
	| "w"
	| "l"
	| "winp"
	| "k"
	| "d"
	| "a"
	| "kda"
	| "lh"
	| "dn"
	| "lhm"
	| "gold"
	| "xp"
	| "gpm"
	| "xpm"
	| "nw"
	| "hd"
	| "hdm"
	| "td"
	| "hh"
	| "obs"
	| "sen"
	| "stun"
	| "fb"
	| "kMax"
	| "aMax"
	| "lhMax"
	| "nwMax"
	| "gpmMax"
	| "xpmMax"
	| "hdMax"
	| "hhMax";

export type PlayerStatsPlus = Record<MobaPlayerStatKey, number>;

type MobaTeamStatKey =
	| "k"
	| "d"
	| "a"
	| "lh"
	| "gold"
	| "xp"
	| "hd"
	| "td"
	| "hh"
	| "obs"
	| "tw"
	| "rax"
	| "rosh"
	| "fb"
	| "winp"
	| "gpm"
	| "kpm"
	| "kd";

export type TeamStatAttr =
	| MobaTeamStatKey
	| `opp${Capitalize<MobaTeamStatKey>}`;
