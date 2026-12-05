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

test("moba career zones, ceilings and hidden traits", async () => {
	resetG();

	const N = 1500;
	type Career = {
		tal: number;
		trait: string;
		ceil: number;
		ceilBase: number;
		potAt17: number;
		ovrs: Record<number, number>;
		shownAt?: number;
	};
	const careers: Career[] = [];

	for (let i = 0; i < N; i++) {
		const p = player.generate(0, 17, g.get("season"), false, DEFAULT_LEVEL);
		await player.develop(p, 0);
		const r = p.ratings[0] as any;
		const career: Career = {
			tal: r.tal,
			trait: r.trait,
			ceil: r.ceil,
			ceilBase: r.ceilBase,
			potAt17: r.pot,
			ovrs: { 17: r.ovr },
		};
		assert.strictEqual(r.traitShown, false);
		for (let age = 18; age <= 34; age++) {
			r.season += 1;
			await player.develop(p, 1);
			career.ovrs[age] = r.ovr;
			if (r.traitShown && career.shownAt === undefined) {
				career.shownAt = age;
			}
			// Scouts can't see the trait before it's revealed
			if (!r.traitShown) {
				assert.strictEqual(r.pot, Math.max(r.ovr, r.ceilBase));
			}
		}
		careers.push(career);
	}

	const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
	const peakOvr = (c: Career) => Math.max(...Object.values(c.ovrs));
	const byTrait = (trait: string) => careers.filter((c) => c.trait === trait);
	const talented = careers.filter((c) => c.tal > 0.7 && c.trait === "normal");
	const untalented = careers.filter((c) => c.tal < 0.3 && c.trait === "normal");
	const growth = (cs: Career[]) =>
		mean(cs.map((c) => c.ovrs[21]! - c.ovrs[17]!));
	const reachedCeiling = (cs: Career[]) =>
		cs.filter((c) => peakOvr(c) >= c.ceil - 2).length / cs.length;

	const meanByAge = Object.fromEntries(
		[17, 19, 21, 23, 25, 27, 29, 31, 34].map((age) => [
			age,
			Math.round(10 * mean(careers.map((c) => c.ovrs[age]!))) / 10,
		]),
	);
	const info = {
		meanByAge,
		traits: {
			bust: byTrait("bust").length,
			gem: byTrait("gem").length,
		},
		growth17to21: {
			talented: growth(talented),
			untalented: growth(untalented),
			bust: growth(byTrait("bust")),
			gem: growth(byTrait("gem")),
		},
		reachedCeiling: {
			talented: reachedCeiling(talented),
			untalented: reachedCeiling(untalented),
		},
		peakMinusScoutCeiling: {
			normal: mean(byTrait("normal").map((c) => peakOvr(c) - c.ceilBase)),
			bust: mean(byTrait("bust").map((c) => peakOvr(c) - c.ceilBase)),
			gem: mean(byTrait("gem").map((c) => peakOvr(c) - c.ceilBase)),
		},
		peakOvr: {
			mean: mean(careers.map(peakOvr)),
			p90: careers.map(peakOvr).toSorted((a, b) => a - b)[Math.floor(0.9 * N)],
			max: Math.max(...careers.map(peakOvr)),
		},
		meanRevealAge: mean(careers.map((c) => c.shownAt!)),
	};
	console.log(JSON.stringify(info, null, 1));

	// Growth zone: talented players grow a lot, untalented ones barely
	assert.isAbove(info.growth17to21.talented, info.growth17to21.untalented + 8);
	assert.isAbove(info.growth17to21.gem, info.growth17to21.bust);
	// Not everyone reaches their ceiling
	assert.isAbove(info.reachedCeiling.talented, info.reachedCeiling.untalented);
	assert.isBelow(info.reachedCeiling.untalented, 0.7);
	// Busts fall short of what scouts saw, gems go past it
	assert.isBelow(info.peakMinusScoutCeiling.bust, -5);
	assert.isAbove(info.peakMinusScoutCeiling.gem, 0);
	// Peak, then decline, then veteran
	assert.isAbove(meanByAge[23]!, meanByAge[17]! + 8);
	assert.isAbove(meanByAge[25]!, meanByAge[29]!);
	assert.isAbove(meanByAge[29]!, meanByAge[34]!);
	// Every trait is known by the end of the growth zone
	assert.isTrue(
		careers.every((c) => c.shownAt !== undefined && c.shownAt <= 22),
	);
}, 60_000);
