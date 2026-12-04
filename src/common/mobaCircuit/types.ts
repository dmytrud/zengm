// State of the moba tournament circuit. Plain JSON, stored in the mobaCircuit game attribute.

export type Slot = 0 | 1;

export type SeriesLink = {
	series: string;
	slot: Slot;
};

export type Series = {
	id: string;
	// Shown in the UI, like "Upper bracket round 1" or "Grand final"
	label: string;
	// Used to group series in the UI, and to order them
	round: number;
	tids: [number | null, number | null];
	bestOf: number;
	wins: [number, number];
	done: boolean;
	// Index into tids. undefined for a draw (only possible with an even bestOf)
	winner?: Slot;
	// Where the winner and loser go next, if anywhere
	winnerTo?: SeriesLink;
	loserTo?: SeriesLink;
	// Final place of the loser/winner, if this series decides it, like "5-8th"
	loserPlace?: string;
	winnerPlace?: string;
};

export type BracketStage = {
	type: "singleElim" | "doubleElim";
	// Seed order, best first
	tids: number[];
	series: Series[];
};

export type RoundRobinGroup = {
	name: string;
	tids: number[];
	series: Series[];
};

export type RoundRobinStage = {
	type: "roundRobin";
	groups: RoundRobinGroup[];
	advancePerGroup: number;
};

export type GslStage = {
	type: "gsl";
	groups: {
		name: string;
		tids: number[];
		series: Series[];
	}[];
};

export type SwissStage = {
	type: "swiss";
	tids: number[];
	winsToAdvance: number;
	lossesToEliminate: number;
	bestOf: number;
	rounds: Series[][];
};

export type GroupStage = RoundRobinStage | GslStage | SwissStage;

export type QualifierStage = {
	type: "qualifier";
	// One bracket per qualifying spot, the winner of each bracket qualifies
	brackets: BracketStage[];
};

export type TournamentKind = "operator" | "major" | "summer" | "ti";

export type Period = "Winter" | "Spring" | "Summer" | "Autumn";

export type Placement = {
	tid: number;
	// Like "1st" or "5-8th"
	place: string;
	// Best possible place, for sorting
	rank: number;
	points: number;
	// Thousands of dollars
	prize: number;
};

export type GroupFormat = "swiss" | "roundRobin" | "gsl";
export type PlayoffFormat = "singleElim" | "doubleElim";

export type Tournament = {
	id: number;
	name: string;
	kind: TournamentKind;
	tier: 1 | 2;
	period: Period;
	// Index of the calendar slot this tournament is played in
	slot: number;
	status: "upcoming" | "qualifier" | "groups" | "playoffs" | "done";

	// Number of teams in the main event (group stage)
	numTeams: number;
	// Number of teams that make the playoffs, numTeams / 2
	numPlayoffTeams: number;
	qualifierSlots: number;
	qualifierBracketSize: number;
	groupFormat: GroupFormat;
	// Only for round robin groups
	groupSize: number;
	playoffFormat: PlayoffFormat;
	finalBestOf: number;
	// Thousands of dollars, already scaled to the salary cap
	prizePool: number;
	pointsScale: number;

	// Filled in when the tournament starts
	invited: number[];
	qualifierTids: number[];
	qualified: number[];
	qualifier?: QualifierStage;
	groups?: GroupStage;
	playoffs?: BracketStage;
	placements: Placement[];
};

export type ScheduledMap = {
	tournamentId: number;
	seriesId: string;
	homeTid: number;
	awayTid: number;
};

export type MobaCircuit = {
	season: number;
	// All teams in the circuit, best first, at the start of the season. Used to break ties in the points ranking.
	seedOrder: number[];
	tier1: number[];
	tier2: number[];
	// Circuit points this season, by tid
	points: Record<number, number>;
	// Prize money won this season, by tid, in thousands of dollars
	prizes: Record<number, number>;
	tournaments: Tournament[];
	// Calendar: tournament ids played at the same time, tier 1 event first
	slots: number[][];
	// Index into slots, slots.length when the circuit is over
	currentSlot: number;
	// Maps scheduled for the current day
	today: ScheduledMap[];
	// Winner of the last tournament (The International)
	champion?: number;
};
