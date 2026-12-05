// raw: recorded directly in game sim
// derived: still stored in database, but not directly recorded in game sim
// not present in this file: transiently derived things, like KDA and GPM
const stats = {
	derived: [] as const,
	raw: [
		"gp",
		"gs",
		"min",
		// Maps won
		"w",
		"k",
		"d",
		"a",
		"lh",
		"dn",
		// Gold and experience earned
		"gold",
		"xp",
		// Net worth at the end of the map
		"nw",
		// Hero damage, tower damage, healing
		"hd",
		"td",
		"hh",
		// Observer and sentry wards placed
		"obs",
		"sen",
		// Seconds of disables on enemy heroes
		"stun",
		// First blood
		"fb",
	] as const,
	max: [
		"kMax",
		"aMax",
		"lhMax",
		"nwMax",
		"hdMax",
		"hhMax",
		"gpmMax",
		"xpmMax",
	] as const,
};

export default stats;
