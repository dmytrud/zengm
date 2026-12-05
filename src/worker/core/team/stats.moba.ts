import helpers from "../../util/helpers.ts";

const raw = [
	// Maps won
	"pts",
	"k",
	"d",
	"a",
	"lh",
	"gold",
	"xp",
	"hd",
	"td",
	"hh",
	"obs",
	// Towers, barracks and Roshans taken
	"tw",
	"rax",
	"rosh",
	"fb",
] as const;

// raw: recorded directly in game sim
// derived: still stored in database, but not directly recorded in game sim
// not present in this file: transiently derived things, like kills per map
const stats = {
	derived: [],
	raw: [
		"gp",
		"min",
		...raw,
		...raw.map((stat) => `opp${helpers.upperCaseFirstLetter(stat)}` as const),
	] as const,
};

export default stats;
