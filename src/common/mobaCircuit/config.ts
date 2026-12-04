// Everything about the circuit that is a matter of taste lives here, so it is easy to change: names, prize pools, points.

// Big events. Each season has exactly one summer event, picked at random.
export const TI_NAME = "The International";
export const SUMMER_EVENT_NAMES = ["Esports World Cup", "Riyadh Masters"];

// Majors are named after the host city
export const MAJOR_CITIES = [
	"Amsterdam",
	"Bali",
	"Berlin",
	"Birmingham",
	"Bucharest",
	"Copenhagen",
	"Dubai",
	"Kuala Lumpur",
	"Lima",
	"Lisbon",
	"Manila",
	"Montreal",
	"Seattle",
	"Singapore",
	"Stockholm",
	"Warsaw",
];

// Fictional tournament operators. Their events fill the calendar between the big events.
export const OPERATOR_BRANDS = [
	"Apex",
	"Aurora",
	"Crimson",
	"Eclipse",
	"Helix",
	"Ironclad",
	"Nexus",
	"Nova",
	"Polaris",
	"Pulse",
	"Quantum",
	"Solstice",
	"Starfall",
	"Titan",
	"Vortex",
	"Zenith",
];
export const OPERATOR_EVENT_TYPES = [
	"Championship",
	"Clash",
	"Cup",
	"Invitational",
	"League",
	"Masters",
	"Open",
	"Series",
	"Showdown",
];
export const TIER_2_EVENT_TYPES = [
	"Challenger",
	"Contenders",
	"Division II",
	"Proving Grounds",
	"Rising Stars",
];

// Thousands of dollars, for the default salary cap. Scaled with the salary cap of the league. Each operator event gets a random amount between the two values.
export const PRIZE_POOLS = {
	ti: [25000, 25000],
	summer: [10000, 12000],
	major: [4000, 5000],
	tier1Operator16: [1500, 2500],
	tier1Operator8: [750, 1250],
	tier2Operator16: [250, 350],
	tier2Operator8: [100, 200],
} as const;

// Percent of the prize pool by place, for events with 16 or 8 teams (smaller events use the start of the 8 team table, renormalized)
export const PRIZE_SHARES: Record<number, number[]> = {
	16: [39, 20, 12, 8, 5, 5, 2.5, 2.5, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5],
	8: [45, 22, 13, 9, 3, 3, 2.5, 2.5],
};

// Circuit points by place, before scaling by the event's importance
export const BASE_POINTS = [
	1000, 700, 500, 400, 300, 300, 250, 250, 150, 150, 150, 150, 100, 100, 100,
	100,
];

export const POINTS_SCALE = {
	major: 1,
	summer: 0.8,
	// The International is after the last invites, but its points still count for the final ranking, which seeds the next season
	ti: 1.5,
	tier1Operator16: 0.35,
	tier1Operator8: 0.25,
	tier2Operator16: 0.12,
	tier2Operator8: 0.08,
} as const;

// Teams in tier 1, if there are enough teams for a second tier
export const NUM_TIER_1 = 20;
export const MIN_TEAMS_FOR_TIER_2 = 30;
