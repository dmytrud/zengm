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
		text: "Рік стагнації – розвиток майже зупинився",
		good: false,
	},
	breakout: { text: "Несподіваний прорив у розвитку", good: true },
	setback: { text: "Регрес – відкат у формі", good: false },
	ageless: { text: "Тримає форму всупереч віку", good: true },
	sharpDecline: { text: "Різке падіння форми", good: false },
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
				text: "Провів усе літо в залі з персональним тренером",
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
				text: "Ветеран команди взяв його під опіку – краще розуміє гру",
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
				text: "Проблеми поза майданчиком відволікали від баскетболу",
				good: false,
			};
		},
	},
	{
		prob: 0.04,
		apply: (ratings) => {
			change(ratings, ["endu", "spd"], -randInt(2, 4));
			return {
				text: "Пропустив підготовку до сезону через хворобу",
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
					text: "Перебудував техніку кидка – і це спрацювало",
					good: true,
				};
			}
			change(ratings, ["tp", "fg", "ft"], -randInt(2, 4));
			return {
				text: "Перебудував техніку кидка – невдало, влучність просіла",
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
				text: "Після великого контракту втратив мотивацію",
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
				text: "Перейшов на нову дієту й режим відновлення",
				good: true,
			};
		},
	},
	{
		prob: 0.03,
		maxAge: 24,
		apply: (ratings) => {
			change(ratings, ["stre"], randInt(3, 7));
			return { text: "Набрав м'язову масу за літо", good: true };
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
