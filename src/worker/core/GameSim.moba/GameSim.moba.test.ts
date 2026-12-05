import { assert, describe, test } from "vitest";
import GameSim from "./index.ts";
import { POSITIONS } from "../../../common/constants.moba.ts";
import stats from "../player/stats.moba.ts";
import teamStats from "../team/stats.moba.ts";

let pid = 0;
const makeTeam = (id: number, ovr: number) => ({
	id,
	stat: Object.fromEntries(
		teamStats.raw
			.filter((key) => !key.startsWith("opp"))
			.map((key) => [key, 0]),
	) as Record<string, any>,
	player: POSITIONS.map((pos) => {
		const r = ovr / 100;
		return {
			id: pid++,
			name: `Player ${pid}`,
			pos,
			ovrs: Object.fromEntries(
				POSITIONS.map((p) => [p, p === pos ? ovr : ovr - 15]),
			),
			compositeRating: {
				carry: r,
				mechanics: r,
				laning: r,
				teamfight: r,
				macro: r,
				support: r,
				leadership: r,
				heroPool: r,
				consistency: r,
			},
			injured: false,
			injury: { gamesRemaining: 0, type: "Healthy" },
			skills: [],
			stat: Object.fromEntries(stats.raw.map((key) => [key, 0])) as Record<
				string,
				number
			>,
		};
	}),
});

const sim = (ovr0: number, ovr1: number, n: number) => {
	let wins0 = 0;
	const durations = [];
	const kills = [];
	const results = [];
	for (let i = 0; i < n; i++) {
		const result = new GameSim({
			gid: i,
			teams: [makeTeam(0, ovr0), makeTeam(1, ovr1)] as any,
			doPlayByPlay: i === 0,
		}).run();
		if (result.team[0].stat.pts === 1) {
			wins0 += 1;
		}
		durations.push(result.team[0].stat.min);
		kills.push(result.team[0].stat.k + result.team[1].stat.k);
		results.push(result);
	}
	const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
	return {
		winPct: wins0 / n,
		duration: avg(durations),
		kills: avg(kills),
		results,
	};
};

describe("moba game sim", () => {
	test("plays maps with sensible results", () => {
		const even = sim(60, 60, 200);
		const gap = sim(65, 55, 200);
		const big = sim(70, 50, 200);
		const r = even.results[0]!;
		// Every lineup player gets a hero and the winner has 1 map
		for (const t of r.team) {
			assert.strictEqual(
				t.player.filter((p: any) => p.hero !== undefined).length,
				5,
			);
		}
		assert.strictEqual(r.team[0].stat.pts + r.team[1].stat.pts, 1);
		assert.isAbove(gap.winPct, 0.55);
		assert.isAbove(big.winPct, gap.winPct - 0.1);
		assert.isAbove(even.duration, 20);
		assert.isBelow(even.duration, 65);
	}, 30_000);
});
