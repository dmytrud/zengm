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
