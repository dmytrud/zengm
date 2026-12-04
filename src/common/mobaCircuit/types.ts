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
	winnerTo?: SeriesLink;
	loserTo?: SeriesLink;
	// Place given to the loser when they are eliminated by losing this series, like "3rd" or "5-8th"
	loserPlace?: string;
	// Place given to the winner, only for the final
	winnerPlace?: string;
};

export type BracketStage = {
	type: "singleElim" | "doubleElim";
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
	// Number of teams advancing from each group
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

export type QualifierStage = {
	type: "qualifier";
	// Each bracket produces one team for the main event
	brackets: BracketStage[];
};

export type Stage =
	| BracketStage
	| RoundRobinStage
	| GslStage
	| SwissStage
	| QualifierStage;

export type TournamentKind = "major" | "summer" | "ti" | "operator";

export type Placement = {
	tid: number;
	place: string;
	points: number;
	prize: number;
};

export type Tournament = {
	id: number;
	name: string;
	kind: TournamentKind;
	tier: 1 | 2;
	status: "upcoming" | "qualifier" | "groups" | "playoffs" | "done";
	numTeams: number;
	invited: number[];
	// Teams that entered through the qualifier
	qualified: number[];
	qualifierTids: number[];
	qualifierSlots: number;
	groupFormat: "swiss" | "roundRobin" | "gsl";
	playoffFormat: "singleElim" | "doubleElim";
	numPlayoffTeams: number;
	// Thousands of dollars
	prizePool: number;
	qualifier?: QualifierStage;
	groups?: RoundRobinStage | GslStage | SwissStage;
	playoffs?: BracketStage;
	// Teams knocked out so far, in the order they get places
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
	tier1: number[];
	tier2: number[];
	// Circuit points this season, by tid
	points: Record<number, number>;
	tournaments: Tournament[];
	// Pairs of tournament ids that run at the same time: a tier 1 event, and a tier 2 event that starts after the tier 1 qualifier
	slots: [number, number | null][];
	currentSlot: number;
	today: ScheduledMap[];
	champion?: number;
};
