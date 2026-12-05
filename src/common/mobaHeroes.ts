// The hero pool of the moba variant. All heroes are original, made up for this game.

import type { Position } from "./types.moba.ts";

export type HeroAttribute = "str" | "agi" | "int" | "uni";

export type Hero = {
	id: number;
	name: string;
	attr: HeroAttribute;
	// How well the hero fits each position, 0 to 1
	roles: Partial<Record<Position, number>>;
	// 0 to 1 each
	traits: {
		// Strength in the first 10-15 minutes
		laning: number;
		// How much the hero gains from farm and time
		scaling: number;
		teamfight: number;
		// Catching heroes out of position
		pickoff: number;
		// Taking towers
		push: number;
		// Stuns, silences and other disables
		control: number;
		// Heals and saves
		sustain: number;
	};
};

type HeroDef = [
	name: string,
	attr: HeroAttribute,
	roles: Partial<Record<Position, number>>,
	// laning, scaling, teamfight, pickoff, push, control, sustain, from 0 to 9
	traits: string,
];

const HERO_DEFS: HeroDef[] = [
	// Carries
	["Ashen Duelist", "agi", { P1: 1, P2: 0.4 }, "4945424"],
	["Glassblade", "agi", { P1: 1 }, "3963531"],
	["Thornback Ravager", "str", { P1: 0.9, P3: 0.5 }, "5865352"],
	["Mirage Dancer", "agi", { P1: 1, P2: 0.3 }, "3854612"],
	["Hollow King", "str", { P1: 0.9, P3: 0.4 }, "5776253"],
	["Venomweaver", "agi", { P1: 0.8, P2: 0.5 }, "6655632"],
	["Ironclad Sentinel", "str", { P1: 0.7, P3: 0.7 }, "5765363"],
	["Sunforged Archer", "agi", { P1: 0.9, P2: 0.4 }, "6754721"],
	["Night Reaper", "agi", { P1: 0.8, P2: 0.6 }, "4847533"],
	["Riftstalker", "uni", { P1: 0.8, P2: 0.6 }, "5739614"],
	["Brineguard Corsair", "str", { P1: 0.7, P3: 0.6 }, "6656442"],
	["Clockwork Hound", "agi", { P1: 0.9 }, "4863920"],

	// Mids
	["Storm Herald", "int", { P2: 1, P4: 0.3 }, "7586443"],
	["Ember Sage", "int", { P2: 0.9, P4: 0.4 }, "7377531"],
	["Shade of Vesh", "agi", { P2: 1, P1: 0.4 }, "6657621"],
	["Quillcaster", "int", { P2: 0.8, P4: 0.5 }, "8486461"],
	["Frost Oracle", "int", { P2: 0.7, P5: 0.5 }, "6476283"],
	["Arcane Tinkerer", "int", { P2: 1 }, "5865920"],
	["Voidwalker", "uni", { P2: 0.9, P3: 0.4 }, "5687652"],
	["Twin Blade Kael", "agi", { P2: 0.9, P1: 0.5 }, "6747631"],
	["Pyre Lord", "str", { P2: 0.7, P3: 0.6 }, "7577541"],
	["Lightning Vixen", "int", { P2: 0.9 }, "8459522"],
	["Mindbreaker", "int", { P2: 0.8, P4: 0.4 }, "6566272"],
	["Gravekeeper", "uni", { P2: 0.7, P1: 0.4 }, "5655644"],

	// Offlaners
	["Stonehide Warden", "str", { P3: 1 }, "6493283"],
	["Rampart Titan", "str", { P3: 1, P5: 0.2 }, "5493394"],
	["Howling Berserker", "str", { P3: 0.9, P1: 0.3 }, "7666442"],
	["Thunder Ram", "str", { P3: 0.9, P4: 0.4 }, "6284373"],
	["Bramble Shaman", "int", { P3: 0.7, P4: 0.5 }, "6485465"],
	["Warlord Gorrath", "str", { P3: 0.9 }, "7593553"],
	["Tidecaller", "str", { P3: 0.9, P4: 0.3 }, "5391391"],
	["Cinder Golem", "uni", { P3: 0.8, P2: 0.4 }, "6574462"],
	["Plaguebringer", "int", { P3: 0.8, P5: 0.3 }, "7376445"],
	["Bulwark Knight", "str", { P3: 0.9, P5: 0.3 }, "5483386"],
	["Skyrender", "uni", { P3: 0.8, P2: 0.3 }, "6476552"],
	["Wildheart Druid", "uni", { P3: 0.7, P1: 0.4 }, "6763833"],

	// Soft supports
	["Shadow Trickster", "agi", { P4: 1 }, "6247731"],
	["Wind Rider", "int", { P4: 0.9, P2: 0.3 }, "6347651"],
	["Moonlit Huntress", "agi", { P4: 0.9, P1: 0.3 }, "7348532"],
	["Hexwright", "int", { P4: 0.9, P5: 0.6 }, "5266282"],
	["Chainhook Brute", "str", { P4: 1, P3: 0.3 }, "6339172"],
	["Duskblade Assassin", "agi", { P4: 0.8, P2: 0.4 }, "6339640"],
	["Spellthief", "uni", { P4: 0.8, P2: 0.4 }, "5456552"],
	["Gale Whisperer", "int", { P4: 0.8, P5: 0.5 }, "5371274"],
	["Earthshaper", "str", { P4: 0.9, P5: 0.4 }, "5193391"],
	["Lantern Wisp", "uni", { P4: 0.7, P5: 0.7 }, "4362348"],
	["Iron Monk", "str", { P4: 0.8, P3: 0.4 }, "7357253"],
	["Prowling Lynx", "agi", { P4: 0.9 }, "6348520"],

	// Hard supports
	["Dawnbringer", "int", { P5: 1 }, "5271149"],
	["Healing Spring", "int", { P5: 1, P4: 0.3 }, "4171259"],
	["Grim Chanter", "int", { P5: 0.9, P4: 0.5 }, "6383262"],
	["Frostbinder", "int", { P5: 1, P4: 0.4 }, "6283173"],
	["Wardmother", "int", { P5: 0.9 }, "4272258"],
	["Bone Seer", "int", { P5: 0.9, P4: 0.5 }, "5374265"],
	["Silent Abbess", "int", { P5: 0.9 }, "5262158"],
	["Reed Witch", "int", { P5: 0.8, P4: 0.6 }, "6265463"],
	["Coral Matriarch", "str", { P5: 0.8, P3: 0.4 }, "4282376"],
	["Rune Smith", "uni", { P5: 0.8, P4: 0.5 }, "5263267"],
	["Starfall Priestess", "int", { P5: 0.9, P4: 0.5 }, "5374356"],
	["Mudskipper Shaman", "agi", { P5: 0.7, P4: 0.6 }, "6264363"],
];

export const HEROES: Hero[] = HERO_DEFS.map(([name, attr, roles, t], id) => {
	const trait = (i: number) => Number(t[i]) / 9;
	return {
		id,
		name,
		attr,
		roles,
		traits: {
			laning: trait(0),
			scaling: trait(1),
			teamfight: trait(2),
			pickoff: trait(3),
			push: trait(4),
			control: trait(5),
			sustain: trait(6),
		},
	};
});

export const getHero = (id: number) => HEROES[id];

// Deterministic random number from 0 to 1, so a player's favorite heroes stay the same without storing them
const hashRandom = (a: number, b: number) => {
	let h = (a * 374761393 + b * 668265263) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
};

// How good a player is with a hero, 0 to 1. Players with a deep hero pool (the hp rating, 0 to 100) are comfortable on more heroes. Everyone has a few signature heroes they are great on.
export const heroComfort = (
	pid: number,
	heroId: number,
	heroPool: number,
	pos: string,
) => {
	const hero = HEROES[heroId]!;
	const roleFit = hero.roles[pos as Position] ?? 0;
	const affinity = hashRandom(pid, heroId);
	// Signature heroes: the top few by affinity among heroes for their role
	const signature = affinity > 0.85 && roleFit >= 0.7 ? 0.15 : 0;
	const base = 0.35 + 0.45 * (heroPool / 100) + 0.25 * (affinity - 0.5);
	return Math.max(0, Math.min(1, roleFit * base + signature + 0.15 * roleFit));
};

// The best heroes of a player at their position, best first
export const signatureHeroes = (
	pid: number,
	heroPool: number,
	pos: string,
	num: number = 3,
) =>
	HEROES.map((hero) => ({
		hero,
		comfort: heroComfort(pid, hero.id, heroPool, pos),
	}))
		.sort((a, b) => b.comfort - a.comfort)
		.slice(0, num);
