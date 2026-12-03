import type {
	PlayerRatings,
	RatingKey,
} from "../../../common/types.basketball.ts";
import { choice, randInt, uniform } from "../../../common/random.ts";
import limitRating from "./limitRating.ts";

type Note = {
	text: string;
	good: boolean;
};

const SEASON_TYPE_NOTES: Record<string, Note> = {
	stagnation: {
		text: "Year of stagnation – development nearly stalled",
		good: false,
	},
	breakout: { text: "Unexpected development breakthrough", good: true },
	setback: { text: "Setback – regressed in form", good: false },
	ageless: { text: "Defying age, still in shape", good: true },
	sharpDecline: { text: "Sharp drop in form", good: false },
};

export const getSeasonTypeNotes = (seasonType: string | undefined): Note[] => {
	if (seasonType === undefined) {
		return [];
	}
	const note = SEASON_TYPE_NOTES[seasonType];
	return note ? [note] : [];
};

const SKILL_KEYS: RatingKey[] = [
	"ins",
	"dnk",
	"ft",
	"fg",
	"tp",
	"oiq",
	"diq",
	"drb",
	"pss",
	"reb",
];

const change = (ratings: PlayerRatings, keys: RatingKey[], amount: number) => {
	for (const key of keys) {
		ratings[key] = limitRating(ratings[key] + amount);
	}
};

type CareerEvent = {
	prob: number;
	minAge?: number;
	maxAge?: number;
	apply: (ratings: PlayerRatings) => Note;
};

const EVENTS: CareerEvent[] = [
	{
		prob: 0.08,
		apply: (ratings) => {
			const keys = [choice(SKILL_KEYS), choice(SKILL_KEYS), choice(SKILL_KEYS)];
			change(ratings, keys, randInt(1, 3));
			return {
				text: "Spent the whole summer in the gym with a personal trainer",
				good: true,
			};
		},
	},
	{
		prob: 0.06,
		maxAge: 25,
		apply: (ratings) => {
			change(ratings, ["oiq", "diq"], randInt(2, 4));
			return {
				text: "A team veteran took him under his wing – understands the game better",
				good: true,
			};
		},
	},
	{
		prob: 0.06,
		apply: (ratings) => {
			const keys = [choice(SKILL_KEYS), choice(SKILL_KEYS)];
			change(ratings, keys, -randInt(1, 3));
			return {
				text: "Off-court problems distracted him from basketball",
				good: false,
			};
		},
	},
	{
		prob: 0.04,
		apply: (ratings) => {
			change(ratings, ["endu", "spd"], -randInt(2, 4));
			return {
				text: "Missed preseason training due to illness",
				good: false,
			};
		},
	},
	{
		prob: 0.05,
		apply: (ratings) => {
			if (Math.random() < 0.5) {
				change(ratings, ["tp", "fg", "ft"], randInt(2, 5));
				return {
					text: "Rebuilt his shooting form – and it worked",
					good: true,
				};
			}
			change(ratings, ["tp", "fg", "ft"], -randInt(2, 4));
			return {
				text: "Rebuilt his shooting form – it failed, accuracy dropped",
				good: false,
			};
		},
	},
	{
		prob: 0.04,
		minAge: 26,
		apply: (ratings) => {
			change(ratings, ["endu", "oiq", "diq"], -randInt(1, 3));
			return {
				text: "Lost motivation after a big contract",
				good: false,
			};
		},
	},
	{
		prob: 0.04,
		minAge: 29,
		apply: (ratings) => {
			change(ratings, ["stre", "endu", "spd"], randInt(1, 3));
			return {
				text: "Switched to a new diet and recovery routine",
				good: true,
			};
		},
	},
	{
		prob: 0.03,
		maxAge: 24,
		apply: (ratings) => {
			change(ratings, ["stre"], randInt(3, 7));
			return { text: "Put on muscle over the summer", good: true };
		},
	},
];

// Random off-season events for career mode players, which change ratings a bit and make each career more unique
export const applyCareerEvents = (ratings: PlayerRatings, age: number) => {
	const notes: Note[] = [];
	for (const event of EVENTS) {
		if (event.minAge !== undefined && age < event.minAge) {
			continue;
		}
		if (event.maxAge !== undefined && age > event.maxAge) {
			continue;
		}
		if (Math.random() < event.prob * uniform(0.8, 1.2)) {
			notes.push(event.apply(ratings));
		}
	}
	return notes;
};
