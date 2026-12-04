export const SPORTS = [
	"basketball",
	"football",
	"baseball",
	"hockey",
	"moba",
] as const;
export type Sport = (typeof SPORTS)[number];

// Sports that are built on top of another sport's code. In the bundle, __SPORT is set to the base sport, and __MOBA (etc.) flags which variant is active.
export type BaseSport = Exclude<Sport, "moba">;

// Official sports, excluding local variants like moba
export const BASE_SPORTS = SPORTS.filter(
	(sport): sport is BaseSport => sport !== "moba",
);

export const getBaseSport = (sport: Sport): BaseSport => {
	if (sport === "moba") {
		return "basketball";
	}
	return sport;
};

export const getSport = (): Sport => {
	const sport = process.env.SPORT;
	if (sport === undefined) {
		return "basketball";
	}
	const matchedSport = SPORTS.find((s) => s === sport);
	if (matchedSport !== undefined) {
		return matchedSport;
	}
	throw new Error(`Invalid SPORT: ${sport}`);
};
