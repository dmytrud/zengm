// Captain's mode draft: teams take turns banning and picking heroes.

import { HEROES, heroComfort, type Hero } from "../../../common/mobaHeroes.ts";

export type DraftPlayer = {
	id: number;
	pos: string;
	heroPool: number;
	// Overall skill, 0 to 1, so better players get priority on their heroes
	skill: number;
};

export type DraftPick = {
	pid: number;
	heroId: number;
	comfort: number;
};

export type DraftResult = {
	// Index of the team that picked first
	firstPick: 0 | 1;
	picks: [DraftPick[], DraftPick[]];
	bans: [number[], number[]];
	// Order of every ban and pick, for the play by play
	order: { t: 0 | 1; type: "ban" | "pick"; heroId: number; pid?: number }[];
};

// "F" is the first pick team, "S" the second
const SEQUENCE: { team: "F" | "S"; type: "ban" | "pick" }[] = [
	..."FSFSFS".split("").map((team) => ({ team, type: "ban" }) as const),
	..."FSSF".split("").map((team) => ({ team, type: "pick" }) as const),
	..."FSFS".split("").map((team) => ({ team, type: "ban" }) as const),
	..."SFFS".split("").map((team) => ({ team, type: "pick" }) as const),
	..."FS".split("").map((team) => ({ team, type: "ban" }) as const),
	..."FS".split("").map((team) => ({ team, type: "pick" }) as const),
] as { team: "F" | "S"; type: "ban" | "pick" }[];

type TraitKey = keyof Hero["traits"];

// A team wants some of everything, especially teamfight and control
const COMPOSITION_TARGETS: Partial<Record<TraitKey, number>> = {
	teamfight: 3,
	control: 2.5,
	scaling: 2,
	laning: 2.5,
	push: 1.5,
	sustain: 1,
};

const compositionValue = (heroes: Hero[]) => {
	let value = 0;
	for (const [trait, target] of Object.entries(COMPOSITION_TARGETS)) {
		const sum = heroes.reduce(
			(total, hero) => total + hero.traits[trait as TraitKey],
			0,
		);
		// Diminishing returns past the target
		value += Math.min(sum, target) + 0.25 * Math.max(0, sum - target);
	}
	return value;
};

// Some hero styles beat others: pickoff heroes punish teams without control and sustain, push beats scaling, teamfight beats pickoff
export const counterValue = (heroes: Hero[], enemies: Hero[]) => {
	const sum = (list: Hero[], trait: TraitKey) =>
		list.reduce((total, hero) => total + hero.traits[trait], 0);
	if (enemies.length === 0 || heroes.length === 0) {
		return 0;
	}
	return (
		0.3 *
			(sum(heroes, "pickoff") -
				0.6 * (sum(enemies, "control") + sum(enemies, "sustain"))) +
		0.3 * (sum(heroes, "push") - sum(enemies, "scaling")) +
		0.3 * (sum(heroes, "teamfight") - sum(enemies, "pickoff"))
	);
};

const valueOfPick = (
	player: DraftPlayer,
	hero: Hero,
	ownHeroes: Hero[],
	enemyHeroes: Hero[],
) => {
	const comfort = heroComfort(player.id, hero.id, player.heroPool, player.pos);
	return (
		4 * comfort * (0.5 + player.skill) +
		0.6 *
			(compositionValue([...ownHeroes, hero]) - compositionValue(ownHeroes)) +
		0.25 *
			(counterValue([...ownHeroes, hero], enemyHeroes) -
				counterValue(ownHeroes, enemyHeroes))
	);
};

// Best (player, hero) pair still open for a team
const bestPick = (
	players: DraftPlayer[],
	available: Set<number>,
	ownHeroes: Hero[],
	enemyHeroes: Hero[],
	randomness: number,
) => {
	let best: { player: DraftPlayer; hero: Hero; value: number } | undefined;
	for (const player of players) {
		for (const heroId of available) {
			const hero = HEROES[heroId]!;
			const value =
				valueOfPick(player, hero, ownHeroes, enemyHeroes) +
				randomness * Math.random();
			if (!best || value > best.value) {
				best = { player, hero, value };
			}
		}
	}
	return best!;
};

export const draft = (
	teams: [DraftPlayer[], DraftPlayer[]],
	// Better drafters (higher macro/leadership) make fewer mistakes, 0 to 1
	drafting: [number, number],
): DraftResult => {
	const firstPick: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
	const available = new Set(HEROES.map((hero) => hero.id));
	const result: DraftResult = {
		firstPick,
		picks: [[], []],
		bans: [[], []],
		order: [],
	};
	const remaining: [DraftPlayer[], DraftPlayer[]] = [
		[...teams[0]],
		[...teams[1]],
	];
	const heroesOf = (t: 0 | 1) =>
		result.picks[t].map((pick) => HEROES[pick.heroId]!);

	for (const step of SEQUENCE) {
		const t: 0 | 1 = step.team === "F" ? firstPick : firstPick === 0 ? 1 : 0;
		const other: 0 | 1 = t === 0 ? 1 : 0;
		const randomness = 1.5 * (1 - drafting[t]);

		if (step.type === "ban") {
			// Ban what the opponent wants most
			if (remaining[other].length === 0) {
				continue;
			}
			const { hero } = bestPick(
				remaining[other],
				available,
				heroesOf(other),
				heroesOf(t),
				randomness,
			);
			available.delete(hero.id);
			result.bans[t].push(hero.id);
			result.order.push({ t, type: "ban", heroId: hero.id });
		} else {
			if (remaining[t].length === 0) {
				continue;
			}
			const { player, hero } = bestPick(
				remaining[t],
				available,
				heroesOf(t),
				heroesOf(other),
				randomness,
			);
			available.delete(hero.id);
			remaining[t] = remaining[t].filter((p) => p !== player);
			result.picks[t].push({
				pid: player.id,
				heroId: hero.id,
				comfort: heroComfort(player.id, hero.id, player.heroPool, player.pos),
			});
			result.order.push({ t, type: "pick", heroId: hero.id, pid: player.id });
		}
	}

	return result;
};

// How good a team's draft is, for the game sim: comfort on heroes, composition, and counters
export const draftStrength = (result: DraftResult, t: 0 | 1) => {
	const other: 0 | 1 = t === 0 ? 1 : 0;
	const heroes = result.picks[t].map((pick) => HEROES[pick.heroId]!);
	const enemies = result.picks[other].map((pick) => HEROES[pick.heroId]!);
	return {
		composition: compositionValue(heroes) / 12.5,
		counter: counterValue(heroes, enemies),
	};
};
