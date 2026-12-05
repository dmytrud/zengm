// Column definitions for the moba variant, which override the basketball ones with the same key
import { POSITION_NAMES, RATING_NAMES } from "./constants.moba.ts";

const RATING_TITLES: Record<keyof typeof RATING_NAMES, string> = {
	mech: "Mec",
	spd: "Ref",
	endu: "Sta",
	farm: "Frm",
	lane: "Lan",
	awr: "Awr",
	dec: "Dec",
	tf: "TF",
	hp: "HP",
	vis: "Vis",
	com: "Com",
};

export const mobaCols: Record<
	string,
	{
		desc: string;
		sortSequence?: ("asc" | "desc")[];
		sortType?: "number";
		title: string;
	}
> = {};

for (const [key, desc] of Object.entries(RATING_NAMES)) {
	mobaCols[`rating:${key}`] = {
		desc,
		sortSequence: ["desc", "asc"],
		sortType: "number",
		title: RATING_TITLES[key as keyof typeof RATING_TITLES],
	};
}

for (const [pos, desc] of Object.entries(POSITION_NAMES)) {
	mobaCols[`pos:${pos}`] = {
		desc,
		sortType: "number",
		title: pos,
	};
}

const STAT_COLS: Record<string, [title: string, desc: string]> = {
	gp: ["M", "Maps Played"],
	gs: ["MS", "Maps Started"],
	min: ["Len", "Average Map Length"],
	w: ["W", "Maps Won"],
	l: ["L", "Maps Lost"],
	winp: ["Win%", "Map Win Percentage"],
	k: ["K", "Kills"],
	d: ["D", "Deaths"],
	a: ["A", "Assists"],
	kda: ["KDA", "(Kills + Assists) / Deaths"],
	lh: ["LH", "Last Hits"],
	dn: ["DN", "Denies"],
	lhm: ["LH/m", "Last Hits Per Minute"],
	gold: ["Gold", "Gold Earned"],
	xp: ["XP", "Experience Earned"],
	gpm: ["GPM", "Gold Per Minute"],
	xpm: ["XPM", "Experience Per Minute"],
	nw: ["NW", "Net Worth At The End Of The Map"],
	hd: ["HD", "Hero Damage"],
	hdm: ["HD/m", "Hero Damage Per Minute"],
	td: ["TD", "Tower Damage"],
	hh: ["HH", "Hero Healing"],
	obs: ["Obs", "Observer Wards Placed"],
	sen: ["Sen", "Sentry Wards Placed"],
	stun: ["Stun", "Seconds Of Disables On Enemy Heroes"],
	fb: ["FB", "First Bloods"],
	pts: ["W", "Maps Won"],
	tw: ["Tow", "Towers Destroyed"],
	rax: ["Rax", "Barracks Destroyed"],
	rosh: ["Rosh", "Roshans Killed"],
	kpm: ["K/m", "Kills Per Minute"],
	kd: ["K/D", "Kills / Deaths"],
};

for (const [key, [title, desc]] of Object.entries(STAT_COLS)) {
	mobaCols[`stat:${key}`] = {
		desc,
		sortSequence: ["desc", "asc"],
		sortType: "number",
		title,
	};
	const oppKey = `opp${key.charAt(0).toUpperCase()}${key.slice(1)}`;
	mobaCols[`stat:${oppKey}`] = {
		desc: `Opponent ${desc}`,
		sortSequence: ["desc", "asc"],
		sortType: "number",
		title: `Opp ${title}`,
	};
}
// Fewer deaths is better
mobaCols["stat:d"]!.sortSequence = ["asc", "desc"];
