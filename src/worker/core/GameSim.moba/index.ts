// Simulates one map of a 5v5 moba, minute by minute: draft, laning, farming, ganks, teamfights, towers, Roshan, barracks and the ancient.

import { HEROES, type Hero } from "../../../common/mobaHeroes.ts";
import { POSITIONS } from "../../../common/constants.moba.ts";
import { draft, draftStrength, type DraftResult } from "./draft.ts";
import { g } from "../../util/index.ts";

type TeamNum = 0 | 1;

type PlayerGameSim = {
	id: number;
	name: string;
	pos: string;
	ovrs: Record<string, number>;
	compositeRating: Record<string, number>;
	injured: boolean;
	stat: Record<string, any>;
	skills: string[];
	injury: { gamesRemaining: number; type: string };
	[key: string]: any;
};

type TeamGameSim = {
	id: number;
	player: PlayerGameSim[];
	stat: Record<string, any>;
	[key: string]: any;
};

export type MobaEventKind =
	| "lane"
	| "laneKill"
	| "firstBlood"
	| "pickoff"
	| "teamfight"
	| "roshan"
	| "tower"
	| "rax"
	| "ancient";

export type MobaPlayByPlayEvent = {
	// tick is once a minute, so the live view can show the clock and the map moving even when nothing happens
	type: "draft" | "event" | "tick" | "gameOver";
	kind?: MobaEventKind;
	lane?: "top" | "mid" | "bottom";
	// Heroes killed in this event
	dead?: number[];
	// Draft: which hero, banned or picked by which player
	heroId?: number;
	pid?: number;
	draftType?: "ban" | "pick";
	// Buildings of each team: towers left in top, mid, bottom; barracks alive in top, mid, bottom (0 or 1); tier 4 towers left; ancient alive (0 or 1)
	map?: [number[], number[]];
	// Minute of the game
	time: number;
	t?: TeamNum;
	text: string;
	// Score after this event, kills of each team
	kills: [number, number];
	// Gold lead of team 0
	goldLead: number;
	important?: boolean;
	// Stats so far, for the live box score. By pid: k, d, a, lh, dn, gold, xp, nw
	players?: Record<number, number[]>;
	// By team: tw, rax, rosh, gold
	teams?: [number[], number[]];
};

export const LIVE_PLAYER_STATS = [
	"k",
	"d",
	"a",
	"lh",
	"dn",
	"gold",
	"xp",
	"nw",
] as const;
export const LIVE_TEAM_STATS = ["tw", "rax", "rosh", "gold", "a", "d"] as const;

// Every lineup player, with what the sim needs during the map
type Hero5 = {
	p: PlayerGameSim;
	t: TeamNum;
	role: string;
	hero: Hero;
	comfort: number;
	// Skill on this map, about 0.3 to 0.9
	skill: number;
	gold: number;
	xp: number;
	// Kills without dying, for bounties
	streak: number;
};

const ROLE_GPM: Record<string, number> = {
	P1: 500,
	P2: 450,
	P3: 360,
	P4: 240,
	P5: 180,
};
const ROLE_XPM: Record<string, number> = {
	P1: 620,
	P2: 690,
	P3: 560,
	P4: 400,
	P5: 330,
};
// Share of kills and damage
const ROLE_DAMAGE: Record<string, number> = {
	P1: 1.3,
	P2: 1.35,
	P3: 1,
	P4: 0.85,
	P5: 0.55,
};

const LANES = ["top", "mid", "bottom"] as const;
type Lane = (typeof LANES)[number];

// Tier 1-3 towers per lane, then 2 tier 4 towers by the ancient
type Buildings = {
	towers: Record<Lane, number>;
	rax: Record<Lane, number>;
	t4: number;
	ancient: boolean;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);

const pickWeighted = <T>(items: T[], weight: (item: T) => number) => {
	const weights = items.map((item) => Math.max(0, weight(item)));
	const total = weights.reduce((sum, w) => sum + w, 0);
	if (total <= 0) {
		return items[Math.floor(Math.random() * items.length)]!;
	}
	let r = Math.random() * total;
	for (let i = 0; i < items.length; i++) {
		r -= weights[i]!;
		if (r <= 0) {
			return items[i]!;
		}
	}
	return items.at(-1)!;
};

const gaussian = () => {
	let u = 0;
	let v = 0;
	while (u === 0) {
		u = Math.random();
	}
	while (v === 0) {
		v = Math.random();
	}
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const logistic = (x: number) => 1 / (1 + Math.exp(-x));

// Best player for each position, then anyone left. Injured players only play if there is nobody else.
const pickLineup = (players: PlayerGameSim[]) => {
	const lineup: { p: PlayerGameSim; role: string }[] = [];
	const used = new Set<PlayerGameSim>();
	const healthy = players.filter((p) => !p.injured);
	const pools = [healthy, players];

	for (const role of POSITIONS) {
		let chosen: PlayerGameSim | undefined;
		for (const pool of pools) {
			const candidates = pool.filter((p) => !used.has(p));
			const natural = candidates.filter((p) => p.pos === role);
			const list = natural.length > 0 ? natural : candidates;
			chosen = list.toSorted(
				(a, b) => (b.ovrs?.[role] ?? 0) - (a.ovrs?.[role] ?? 0),
			)[0];
			if (chosen) {
				break;
			}
		}
		if (chosen) {
			used.add(chosen);
			lineup.push({ p: chosen, role });
		}
	}
	return lineup;
};

class GameSim {
	id: number;
	day: number | undefined;
	team: [TeamGameSim, TeamGameSim];
	doPlayByPlay: boolean;
	playByPlay: MobaPlayByPlayEvent[] = [];

	heroes: [Hero5[], Hero5[]] = [[], []];
	draftResult: DraftResult;
	draftBonus: [number, number] = [0, 0];
	// Some days a team just plays better
	teamForm: [number, number] = [
		Math.exp(0.07 * gaussian()),
		Math.exp(0.07 * gaussian()),
	];
	macro: [number, number] = [0, 0];
	vision: [number, number] = [0, 0];

	minute = 0;
	buildings: [Buildings, Buildings];
	roshanAt = 0;
	aegis: TeamNum | undefined;
	firstBloodDone = false;
	winner: TeamNum | undefined;

	overtimes = 0;

	constructor({
		gid,
		day,
		teams,
		doPlayByPlay = false,
	}: {
		gid: number;
		day?: number;
		teams: [TeamGameSim, TeamGameSim];
		doPlayByPlay?: boolean;
		[key: string]: unknown;
	}) {
		this.id = gid;
		this.day = day;
		this.team = teams;
		this.doPlayByPlay = doPlayByPlay;

		const makeBuildings = (): Buildings => ({
			towers: { top: 3, mid: 3, bottom: 3 },
			rax: { top: 2, mid: 2, bottom: 2 },
			t4: 2,
			ancient: true,
		});
		this.buildings = [makeBuildings(), makeBuildings()];

		const lineups = ([0, 1] as const).map((t) =>
			pickLineup(this.team[t].player),
		) as [ReturnType<typeof pickLineup>, ReturnType<typeof pickLineup>];

		for (const t of [0, 1] as const) {
			const lineup = lineups[t];
			const avg = (key: string) =>
				lineup.reduce(
					(sum, { p }) => sum + (p.compositeRating[key] ?? 0.5),
					0,
				) / Math.max(1, lineup.length);
			this.macro[t] = 0.6 * avg("macro") + 0.4 * avg("leadership");
			this.vision[t] = lineup
				.filter(({ role }) => role === "P4" || role === "P5")
				.reduce((sum, { p }) => sum + (p.compositeRating.support ?? 0.5), 0);
		}

		this.draftResult = draft(
			lineups.map((lineup) =>
				lineup.map(({ p, role }) => ({
					id: p.id,
					pos: role,
					heroPool: 100 * (p.compositeRating.heroPool ?? 0.5),
					skill: (p.ovrs?.[role] ?? 50) / 100,
				})),
			) as [any, any],
			[
				0.5 * this.macro[0] + 0.5 * this.leadership(lineups[0]),
				0.5 * this.macro[1] + 0.5 * this.leadership(lineups[1]),
			],
		);

		for (const t of [0, 1] as const) {
			for (const { p, role } of lineups[t]) {
				const pick = this.draftResult.picks[t].find(
					(pick) => pick.pid === p.id,
				)!;
				const hero = HEROES[pick.heroId]!;
				const consistency = p.compositeRating.consistency ?? 0.5;
				const ovr = (p.ovrs?.[role] ?? 50) / 100;
				const form = 0.05 * (1.3 - consistency) * gaussian();
				const skill = Math.max(0.15, ovr * (0.8 + 0.3 * pick.comfort) + form);

				p.stat.gp = 1;
				p.stat.gs = 1;
				p.hero = hero.id;
				p.role = role;

				this.heroes[t].push({
					p,
					t,
					role,
					hero,
					comfort: pick.comfort,
					skill,
					gold: 600,
					xp: 0,
					streak: 0,
				});
			}
			const strength = draftStrength(this.draftResult, t);
			this.draftBonus[t] =
				0.06 * (strength.composition - 0.75) + 0.03 * strength.counter;
		}

		this.team[0].draft = this.draftOutput(0);
		this.team[1].draft = this.draftOutput(1);
	}

	leadership(lineup: { p: PlayerGameSim }[]) {
		return Math.max(
			...lineup.map(({ p }) => p.compositeRating.leadership ?? 0.5),
		);
	}

	draftOutput(t: TeamNum) {
		return {
			bans: this.draftResult.bans[t],
			firstPick: this.draftResult.firstPick === t,
		};
	}

	teamName(t: TeamNum) {
		const tid = this.team[t].id;
		const info = Object.hasOwn(g, "teamInfoCache")
			? g.get("teamInfoCache")[tid]
			: undefined;
		return info ? info.name : `Team ${t + 1}`;
	}

	kills(): [number, number] {
		return [this.team[0].stat.k, this.team[1].stat.k];
	}

	teamGold(t: TeamNum) {
		return this.heroes[t].reduce((sum, h) => sum + h.gold, 0);
	}

	goldLead() {
		return this.teamGold(0) - this.teamGold(1);
	}

	// Heroes killed since the last event was logged
	pendingDead: number[] = [];

	log(
		text: string,
		t?: TeamNum,
		important?: boolean,
		kind?: MobaEventKind,
		lane?: Lane,
	) {
		if (!this.doPlayByPlay) {
			return;
		}
		const dead = this.pendingDead;
		this.pendingDead = [];
		this.playByPlay.push({
			type: "event",
			kind,
			lane,
			dead: dead.length > 0 ? dead : undefined,
			time: this.minute,
			t,
			text,
			kills: this.kills(),
			goldLead: Math.round(this.goldLead()),
			important,
			...this.snapshot(),
		});
	}

	tick() {
		if (!this.doPlayByPlay) {
			return;
		}
		this.playByPlay.push({
			type: "tick",
			time: this.minute,
			text: "",
			kills: this.kills(),
			goldLead: Math.round(this.goldLead()),
			...this.snapshot(),
		});
	}

	mapState(): [number[], number[]] {
		return this.buildings.map((b) => [
			...LANES.map((lane) => b.towers[lane]),
			...LANES.map((lane) => (b.rax[lane] > 0 ? 1 : 0)),
			b.t4,
			b.ancient ? 1 : 0,
		]) as [number[], number[]];
	}

	snapshot() {
		const players: Record<number, number[]> = {};
		for (const t of [0, 1] as const) {
			for (const h of this.heroes[t]) {
				players[h.p.id] = LIVE_PLAYER_STATS.map((key) =>
					Math.round(key === "nw" ? h.gold : (h.p.stat[key] ?? 0)),
				);
			}
		}
		const teams = ([0, 1] as const).map((t) =>
			LIVE_TEAM_STATS.map((key) => Math.round(this.team[t].stat[key] ?? 0)),
		) as [number[], number[]];
		return { players, teams, map: this.mapState() };
	}

	logDraft() {
		if (!this.doPlayByPlay) {
			return;
		}
		for (const step of this.draftResult.order) {
			const hero = HEROES[step.heroId]!;
			let text;
			if (step.type === "ban") {
				text = `${this.teamName(step.t)} ban ${hero.name}`;
			} else {
				const h = this.heroes[step.t].find((h) => h.p.id === step.pid)!;
				text = `${this.teamName(step.t)} pick ${hero.name} for ${h.p.name} (${h.role})`;
			}
			this.playByPlay.push({
				type: "draft",
				time: 0,
				t: step.t,
				heroId: step.heroId,
				pid: step.pid,
				draftType: step.type,
				text,
				kills: [0, 0],
				goldLead: 0,
			});
		}
	}

	// Strength of a hero right now: skill, items (gold), and how the hero scales into the late game
	power(h: Hero5, kind: "fight" | "pickoff" | "push") {
		const t = this.minute;
		const scaling =
			1 +
			(h.hero.traits.scaling - 0.5) *
				Math.max(-0.4, Math.min(1, (t - 22) / 25));
		const early =
			1 + (h.hero.traits.laning - 0.5) * Math.max(0, (18 - t) / 18) * 0.6;
		const avgGold = (this.teamGold(0) + this.teamGold(1)) / 10;
		const items = (h.gold / Math.max(1, avgGold)) ** 0.3;
		const trait =
			kind === "fight"
				? 0.6 + 0.5 * h.hero.traits.teamfight + 0.3 * h.hero.traits.control
				: kind === "pickoff"
					? 0.6 + 0.6 * h.hero.traits.pickoff + 0.2 * h.hero.traits.control
					: 0.5 + 0.8 * h.hero.traits.push;
		const composite =
			kind === "fight"
				? 0.7 + 0.5 * (h.p.compositeRating.teamfight ?? 0.5)
				: 0.7 + 0.5 * (h.p.compositeRating.mechanics ?? 0.5);
		return (
			h.skill *
			scaling *
			early *
			items *
			trait *
			composite *
			ROLE_DAMAGE[h.role]! ** 0.3
		);
	}

	teamPower(
		t: TeamNum,
		kind: "fight" | "pickoff" | "push",
		heroes = this.heroes[t],
	) {
		const aegis = this.aegis === t && kind === "fight" ? 1.12 : 1;
		const macro = 1 + 0.15 * (this.macro[t] - 0.5);
		return (
			heroes.reduce((sum, h) => sum + this.power(h, kind), 0) *
			aegis *
			macro *
			this.teamForm[t] *
			(1 + this.draftBonus[t])
		);
	}

	addGold(h: Hero5, gold: number) {
		h.gold += gold;
		h.p.stat.gold += gold;
		this.team[h.t].stat.gold += gold;
	}

	addXp(h: Hero5, xp: number) {
		h.xp += xp;
		h.p.stat.xp += xp;
		this.team[h.t].stat.xp += xp;
	}

	// One hero kills another, the others in the fight might get assists
	recordKill(killer: Hero5, victim: Hero5, helpers: Hero5[]) {
		const firstBlood = !this.firstBloodDone;
		this.pendingDead.push(victim.p.id);
		killer.p.stat.k += 1;
		this.team[killer.t].stat.k += 1;
		victim.p.stat.d += 1;
		this.team[victim.t].stat.d += 1;

		if (!this.firstBloodDone) {
			this.firstBloodDone = true;
			killer.p.stat.fb += 1;
			this.team[killer.t].stat.fb += 1;
			this.log(
				`First blood! ${killer.p.name} (${killer.hero.name}) kills ${victim.p.name} (${victim.hero.name})`,
				killer.t,
				true,
				"firstBlood",
			);
		}

		const bounty = 150 + 8 * this.minute + Math.min(victim.streak, 10) * 60;
		this.addGold(killer, bounty);
		this.addXp(killer, 100 + 15 * this.minute);
		victim.gold = Math.max(0, victim.gold - 30 - 3 * this.minute);
		victim.streak = 0;
		killer.streak += 1;

		for (const h of helpers) {
			if (h !== killer && Math.random() < 0.55 + 0.25 * h.hero.traits.control) {
				h.p.stat.a += 1;
				this.team[h.t].stat.a += 1;
				this.addGold(h, 0.4 * bounty);
				this.addXp(h, 60 + 8 * this.minute);
			}
		}
		return firstBlood;
	}

	killer(attackers: Hero5[]) {
		return pickWeighted(
			attackers,
			(h) => ROLE_DAMAGE[h.role]! * this.power(h, "fight"),
		);
	}

	// Gold and experience from creeps, with lane results in the first 10 minutes
	farm(laneFactor: Map<Hero5, number>) {
		const t = this.minute;
		const timeFactor = 0.55 + (0.75 * Math.min(t, 40)) / 40;
		const lead = this.goldLead();
		for (const team of [0, 1] as const) {
			const ownLead = team === 0 ? lead : -lead;
			// The team ahead controls more of the map
			const mapControl = 1 + 0.12 * Math.tanh(ownLead / 12000);
			for (const h of this.heroes[team]) {
				const farming = 0.7 + 0.6 * (h.p.compositeRating.carry ?? 0.5);
				const lane = laneFactor.get(h) ?? 1;
				const noise = random(0.85, 1.15);
				const creepGold =
					(ROLE_GPM[h.role]! / 60) *
					60 *
					timeFactor *
					farming *
					lane *
					mapControl *
					noise *
					0.82;
				this.addGold(h, creepGold);
				this.addXp(
					h,
					ROLE_XPM[h.role]! * (0.7 + 0.3 * timeFactor) * lane * noise * 0.85,
				);

				const lastHits = creepGold / random(54, 64);
				h.p.stat.lh += lastHits;
				this.team[team].stat.lh += lastHits;
				if (t <= 12 && h.role !== "P4" && h.role !== "P5") {
					h.p.stat.dn += Math.max(
						0,
						random(0, 3) * lane * (h.p.compositeRating.laning ?? 0.5),
					);
				}

				// Wards
				if (h.role === "P5" || h.role === "P4") {
					const rate = h.role === "P5" ? 1 : 0.55;
					const support = 0.7 + 0.6 * (h.p.compositeRating.support ?? 0.5);
					if (Math.random() < 0.3 * rate * support) {
						h.p.stat.obs += 1;
						this.team[team].stat.obs += 1;
					}
					if (Math.random() < 0.28 * rate * support) {
						h.p.stat.sen += 1;
					}
				}
			}
		}
	}

	laning() {
		const laneFactor = new Map<Hero5, number>();
		const byRole = (t: TeamNum, role: string) =>
			this.heroes[t].filter((h) => h.role === role);
		// Safe lane of one team meets the off lane of the other
		const matchups: [Hero5[], Hero5[], Lane][] = [
			[
				[...byRole(0, "P1"), ...byRole(0, "P5")],
				[...byRole(1, "P3"), ...byRole(1, "P4")],
				"bottom",
			],
			[byRole(0, "P2"), byRole(1, "P2"), "mid"],
			[
				[...byRole(0, "P3"), ...byRole(0, "P4")],
				[...byRole(1, "P1"), ...byRole(1, "P5")],
				"top",
			],
		];
		const laneStrength = (heroes: Hero5[]) =>
			heroes.reduce(
				(sum, h) =>
					sum +
					h.skill *
						(0.6 + 0.6 * (h.p.compositeRating.laning ?? 0.5)) *
						(0.6 + 0.6 * h.hero.traits.laning * (0.5 + h.comfort)),
				0,
			);

		const results = [];
		for (const [a, b, lane] of matchups) {
			const sa = laneStrength(a);
			const sb = laneStrength(b);
			const diff = (sa - sb) / Math.max(0.1, sa + sb);
			const adv = Math.tanh(3 * diff + 0.25 * gaussian());
			for (const h of a) {
				laneFactor.set(h, 1 + 0.25 * adv);
			}
			for (const h of b) {
				laneFactor.set(h, 1 - 0.25 * adv);
			}
			results.push({ a, b, lane, adv });
		}
		return { laneFactor, results };
	}

	// Kills in lane during the first 10 minutes
	laneKills(results: { a: Hero5[]; b: Hero5[]; adv: number; lane: Lane }[]) {
		for (const { a, b, adv, lane } of results) {
			if (a.length === 0 || b.length === 0) {
				continue;
			}
			if (Math.random() < 0.075) {
				const aWins = Math.random() < logistic(2.5 * adv);
				const winners = aWins ? a : b;
				const losers = aWins ? b : a;
				const victim = losers[Math.floor(Math.random() * losers.length)]!;
				const firstBlood = this.recordKill(
					this.killer(winners),
					victim,
					winners,
				);
				if (!firstBlood)
					this.log(
						`${winners.map((h) => h.hero.name).join(" and ")} kill ${victim.p.name} (${victim.hero.name}) in lane`,
						winners[0]!.t,
						false,
						"laneKill",
						lane,
					);
			}
		}
	}

	// A small fight away from the rest of the teams
	pickoff() {
		const powers = [this.teamPower(0, "pickoff"), this.teamPower(1, "pickoff")];
		const attacker: TeamNum =
			Math.random() < powers[0]! / (powers[0]! + powers[1]!) ? 0 : 1;
		const defender: TeamNum = attacker === 0 ? 1 : 0;

		const numAttackers = Math.random() < 0.5 ? 2 : 3;
		const attackers = this.heroes[attacker]
			.toSorted(
				(a, b) =>
					this.power(b, "pickoff") * Math.random() -
					this.power(a, "pickoff") * Math.random(),
			)
			.slice(0, numAttackers);
		const victim = pickWeighted(this.heroes[defender], (h) =>
			h.role === "P5" || h.role === "P4" ? 1.4 : h.role === "P1" ? 0.9 : 1,
		);

		// Vision and awareness of the defending team spoil ganks
		const escape =
			0.25 +
			0.15 * (this.vision[defender] - 1) +
			0.2 * ((victim.p.compositeRating.macro ?? 0.5) - 0.5);
		const roll = Math.random();
		const atk = attackers.reduce((sum, h) => sum + this.power(h, "pickoff"), 0);
		const success = logistic(
			1.5 * Math.log(atk / Math.max(0.05, this.power(victim, "fight") * 1.6)),
		);
		if (roll < escape) {
			return;
		}
		if (Math.random() < success) {
			const firstBlood = this.recordKill(
				this.killer(attackers),
				victim,
				attackers,
			);
			this.dealDamage(attackers, 250, 700);
			if (!firstBlood)
				this.log(
					`${this.teamName(attacker)} catch ${victim.p.name} (${victim.hero.name}) out of position`,
					attacker,
					false,
					"pickoff",
				);
		} else if (Math.random() < 0.4) {
			// The gank goes wrong
			const deadAttacker =
				attackers[Math.floor(Math.random() * attackers.length)]!;
			const defenders = [
				victim,
				...this.heroes[defender].filter((h) => h !== victim).slice(0, 1),
			];
			const firstBlood = this.recordKill(
				this.killer(defenders),
				deadAttacker,
				defenders,
			);
			if (!firstBlood)
				this.log(
					`${victim.p.name} (${victim.hero.name}) turns the gank around and kills ${deadAttacker.p.name} (${deadAttacker.hero.name})`,
					defender,
					false,
					"pickoff",
				);
		}
	}

	dealDamage(heroes: Hero5[], min: number, max: number) {
		const scale = 0.6 * (1 + this.minute / 15);
		for (const h of heroes) {
			const damage =
				random(min, max) * scale * ROLE_DAMAGE[h.role]! * (0.6 + 0.8 * h.skill);
			h.p.stat.hd += damage;
			this.team[h.t].stat.hd += damage;
		}
	}

	teamfight() {
		const p0 = this.teamPower(0, "fight");
		const p1 = this.teamPower(1, "fight");
		const probWin0 = logistic(2.2 * Math.log(p0 / p1) + 0.35 * gaussian());
		const winner: TeamNum = Math.random() < probWin0 ? 0 : 1;
		const loser: TeamNum = winner === 0 ? 1 : 0;
		const winnerProb = winner === 0 ? probWin0 : 1 - probWin0;

		// One sided fights when the winner was much stronger
		const loserDeaths = Math.min(
			5,
			Math.max(
				1,
				Math.round(random(1, 3) + 2 * (winnerProb - 0.5) + random(-0.5, 1)),
			),
		);
		const winnerDeaths = Math.max(
			0,
			Math.min(
				loserDeaths - 1,
				Math.round(random(-0.5, 2.2) - (winnerProb - 0.5) * 2),
			),
		);

		const winners = this.heroes[winner];
		const losers = this.heroes[loser];

		this.dealDamage(winners, 700, 1800);
		this.dealDamage(losers, 450, 1300);
		for (const h of [...winners, ...losers]) {
			// Disables and heals
			const stun = h.hero.traits.control * random(1, 7) * (0.6 + 0.8 * h.skill);
			h.p.stat.stun += stun;
			const heal =
				h.hero.traits.sustain *
				random(150, 900) *
				(1 + this.minute / 25) *
				(0.6 + 0.8 * h.skill);
			h.p.stat.hh += heal;
			this.team[h.t].stat.hh += heal;
		}

		const victims = losers
			.toSorted(() => Math.random() - 0.5)
			.slice(0, loserDeaths);
		for (const victim of victims) {
			this.recordKill(this.killer(winners), victim, winners);
		}
		const winnerVictims = winners
			.toSorted(() => Math.random() - 0.5)
			.slice(0, winnerDeaths);
		for (const victim of winnerVictims) {
			this.recordKill(this.killer(losers), victim, losers);
		}

		const wipe = loserDeaths === 5 ? " Team wipe!" : "";
		this.log(
			`${this.teamName(winner)} win a teamfight ${loserDeaths}-for-${winnerDeaths}.${wipe}`,
			winner,
			loserDeaths >= 4,
			"teamfight",
		);

		if (this.aegis === loser && loserDeaths >= 2) {
			this.aegis = undefined;
		}

		// Use the advantage
		this.objectives(winner, loserDeaths - winnerDeaths, true);
	}

	// Take buildings or Roshan after winning a fight, or by pushing when nobody fights
	objectives(t: TeamNum, advantage: number, afterFight: boolean) {
		const other: TeamNum = t === 0 ? 1 : 0;
		const enemy = this.buildings[other];

		if (
			afterFight &&
			this.minute >= 15 &&
			this.minute >= this.roshanAt &&
			advantage >= 2 &&
			Math.random() < 0.45
		) {
			this.roshanAt = this.minute + random(8, 11);
			this.aegis = t;
			this.team[t].stat.rosh += 1;
			this.addTeamGold(t, 200);
			this.log(
				`${this.teamName(t)} kill Roshan and take the Aegis`,
				t,
				true,
				"roshan",
			);
			return;
		}

		const late = this.minute >= 28 ? 1 : 0;
		const numBuildings = afterFight
			? Math.max(1, Math.min(3 + late, advantage + late))
			: 1;
		// Long respawn times late in the game make every won fight count more
		const ancientAdvantage = this.minute >= 48 ? 1 : this.minute >= 32 ? 2 : 3;
		for (let i = 0; i < numBuildings; i++) {
			const outerLanes = LANES.filter((lane) => enemy.towers[lane] > 0);
			if (outerLanes.length > 0 && (Math.random() < 0.85 || !afterFight)) {
				// Push the lane that's furthest along
				const lane = pickWeighted(outerLanes, (l) => 4 - enemy.towers[l]);
				const tier = 4 - enemy.towers[lane];
				// High ground towers need a won fight
				if (tier === 3 && !afterFight) {
					return;
				}
				enemy.towers[lane] -= 1;
				this.towerTaken(
					t,
					`tier ${tier} ${lane} tower`,
					400 + 100 * tier,
					lane,
				);
				continue;
			}
			if (!afterFight) {
				return;
			}
			const openLanes = LANES.filter(
				(lane) => enemy.towers[lane] === 0 && enemy.rax[lane] > 0,
			);
			if (openLanes.length > 0) {
				const lane = openLanes[Math.floor(Math.random() * openLanes.length)]!;
				enemy.rax[lane] = 0;
				this.team[t].stat.rax += 2;
				this.addTeamGold(t, 300);
				const allRax = LANES.every((l) => enemy.rax[l] === 0);
				this.log(
					`${this.teamName(t)} destroy the ${lane} barracks${allRax ? ". Mega creeps!" : ""}`,
					t,
					true,
					"rax",
					lane,
				);
				continue;
			}
			if (
				LANES.some((lane) => enemy.rax[lane] === 0) &&
				advantage >= ancientAdvantage
			) {
				if (enemy.t4 > 0) {
					enemy.t4 -= 1;
					this.towerTaken(t, "tier 4 tower", 500, "mid");
					continue;
				}
				enemy.ancient = false;
				this.winner = t;
				return;
			}
		}
	}

	addTeamGold(t: TeamNum, gold: number) {
		for (const h of this.heroes[t]) {
			this.addGold(h, gold);
		}
	}

	towerTaken(t: TeamNum, name: string, gold: number, lane: Lane) {
		this.team[t].stat.tw += 1;
		this.addTeamGold(t, gold / 2);
		const pushers = this.heroes[t];
		for (const h of pushers) {
			const damage =
				random(200, 900) * (0.4 + h.hero.traits.push) * ROLE_DAMAGE[h.role]!;
			h.p.stat.td += damage;
			this.team[t].stat.td += damage;
		}
		this.log(`${this.teamName(t)} take the ${name}`, t, false, "tower", lane);
	}

	simMinute(laning: ReturnType<GameSim["laning"]>) {
		this.minute += 1;
		const t = this.minute;

		this.farm(t <= 10 ? laning.laneFactor : new Map());

		if (t <= 10) {
			this.laneKills(laning.results);
			if (t >= 4 && Math.random() < 0.12) {
				this.pickoff();
			}
			return;
		}

		if (Math.random() < 0.2) {
			this.pickoff();
		}

		const fightProb =
			Math.min(0.45, 0.1 + (t - 10) * 0.012) + (t > 55 ? 0.3 : 0);
		if (Math.random() < fightProb) {
			this.teamfight();
			if (this.winner !== undefined) {
				return;
			}
		}

		// Split pushing when nothing else happens
		for (const team of [0, 1] as const) {
			const push = this.teamPower(team, "push");
			const other = this.teamPower(team === 0 ? 1 : 0, "push");
			if (Math.random() < 0.1 * (push / other) ** 2 * (t < 15 ? 0.6 : 1)) {
				this.objectives(team, 0, false);
			}
		}
	}

	run() {
		this.logDraft();
		const laning = this.laning();
		for (const { a, b, lane, adv } of laning.results) {
			if (Math.abs(adv) > 0.35 && a[0] && b[0]) {
				const winners = adv > 0 ? a : b;
				this.log(
					`${this.teamName(winners[0]!.t)} are winning the ${lane} lane (${winners.map((h) => h.hero.name).join(", ")})`,
					winners[0]!.t,
					false,
					"lane",
					lane,
				);
			}
		}

		while (this.winner === undefined) {
			this.simMinute(laning);
			if (this.winner === undefined) {
				this.tick();
			}
			if (this.minute > 120) {
				// Should never happen, but just in case
				this.winner = this.goldLead() >= 0 ? 0 : 1;
			}
		}

		this.log(
			`${this.teamName(this.winner)} destroy the Ancient and win the map!`,
			this.winner,
			true,
			"ancient",
		);
		this.finish();

		if (this.doPlayByPlay) {
			this.playByPlay.push({
				type: "gameOver",
				time: this.minute,
				t: this.winner,
				text: "",
				kills: this.kills(),
				goldLead: Math.round(this.goldLead()),
				...this.snapshot(),
			});
		}

		return {
			gid: this.id,
			day: this.day,
			overtimes: 0,
			team: this.team,
			clutchPlays: [],
			playByPlay: this.doPlayByPlay ? this.playByPlay : undefined,
			numPlayersOnCourt: 5,
			neutralSite: true,
			duration: this.minute,
		};
	}

	finish() {
		const minutes = this.minute + random(0, 0.99);
		for (const t of [0, 1] as const) {
			const won = this.winner === t;
			this.team[t].stat.pts = won ? 1 : 0;
			this.team[t].stat.ptsQtrs = [won ? 1 : 0];
			this.team[t].stat.min = minutes;
			for (const h of this.heroes[t]) {
				const s = h.p.stat;
				s.min = minutes;
				s.w = won ? 1 : 0;
				s.nw = Math.round(h.gold);
				for (const key of [
					"gold",
					"xp",
					"lh",
					"dn",
					"hd",
					"td",
					"hh",
					"stun",
				]) {
					s[key] = Math.round(s[key]!);
				}
			}
			for (const key of ["gold", "xp", "lh", "hd", "td", "hh"]) {
				this.team[t].stat[key] = Math.round(this.team[t].stat[key]);
			}
		}
	}
}

export default GameSim;
