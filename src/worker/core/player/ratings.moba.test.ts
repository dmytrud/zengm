import { assert, test } from "vitest";
import { resetG } from "../../../test/helpers.ts";
import { g } from "../../util/index.ts";
import { player } from "../index.ts";
import { DEFAULT_LEVEL } from "../../../common/budgetLevels.ts";
import { POSITIONS, RATINGS } from "../../../common/constants.ts";

const summarize = (values: number[]) => {
	const sorted = values.toSorted((a, b) => a - b);
	const mean = values.reduce((sum, x) => sum + x, 0) / values.length;
	const pct = (q: number) => sorted[Math.floor(q * (sorted.length - 1))]!;
	return { mean, p10: pct(0.1), p50: pct(0.5), p90: pct(0.9), max: pct(1) };
};

test("moba players have moba ratings and positions", async () => {
	resetG();

	assert.deepStrictEqual(POSITIONS, ["P1", "P2", "P3", "P4", "P5"]);

	const p = player.generate(0, 19, g.get("season"), false, DEFAULT_LEVEL);
	await player.develop(p, 0);
	const r = p.ratings[0] as any;
	for (const key of RATINGS) {
		assert.strictEqual(typeof r[key], "number", key);
	}
	assert.include(POSITIONS, r.pos);
	assert.strictEqual(r.tp, undefined);
});

test("moba rating distributions are reasonable", async () => {
	resetG();

	const N = 1500;
	const posCounts: Record<string, number> = {};
	const ovrsByAge: Record<number, number[]> = {
		17: [],
		20: [],
		23: [],
		26: [],
		30: [],
	};

	for (let i = 0; i < N; i++) {
		const p = player.generate(0, 17, g.get("season"), false, DEFAULT_LEVEL);
		await player.develop(p, 0, false, DEFAULT_LEVEL, true);
		ovrsByAge[17]!.push(p.ratings[0]!.ovr);
		let age = 17;
		for (const targetAge of [20, 23, 26, 30]) {
			while (age < targetAge) {
				// Like a new season starting, which is when player.develop is called for 1 year
				age += 1;
				p.ratings[0]!.season += 1;
				await player.develop(p, 1, false, DEFAULT_LEVEL, true);
			}
			ovrsByAge[targetAge]!.push(p.ratings[0]!.ovr);
		}
		const pos = p.ratings[0]!.pos;
		posCounts[pos] = (posCounts[pos] ?? 0) + 1;
	}

	const summary = Object.fromEntries(
		Object.entries(ovrsByAge).map(([age, ovrs]) => [age, summarize(ovrs)]),
	);
	console.log(JSON.stringify({ posCounts, summary }, null, 1));

	// Every position should be reasonably common
	for (const pos of POSITIONS) {
		assert.isAbove(posCounts[pos] ?? 0, N * 0.1, pos);
	}

	// Players should improve as teenagers and decline when old
	assert.isAbove(summary[23]!.mean, summary[17]!.mean + 5);
	assert.isAbove(summary[23]!.mean, summary[30]!.mean);
});
