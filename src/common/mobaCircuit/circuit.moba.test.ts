import { assert, describe, test } from "vitest";
import {
	advanceCircuit,
	createCircuit,
	recordResults,
	scheduleDay,
} from "./circuit.ts";
import { parsePlace, tournamentSeries } from "./tournament.ts";
import {
	makeDoubleElim,
	makeSingleElim,
	recordMap,
	propagate,
} from "./series.ts";
import type { MobaCircuit } from "./types.ts";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// Plays a whole circuit. Better seeds win more often, like in a real season.
const simulate = (numTeams: number) => {
	const circuit = createCircuit({ season: 2026, seedOrder: range(numTeams) });
	const mapsPlayed = new Map<number, number>();
	let numDays = 0;
	const events = [...advanceCircuit(circuit)];

	for (;;) {
		const maps = scheduleDay(circuit);
		if (maps.length === 0) {
			break;
		}
		numDays += 1;
		assert.isBelow(numDays, 2000, "circuit never ends");

		const tidsToday = new Set<number>();
		const results = maps.map((map) => {
			for (const tid of [map.homeTid, map.awayTid]) {
				assert.isFalse(tidsToday.has(tid), "team plays twice in one day");
				tidsToday.add(tid);
				mapsPlayed.set(tid, (mapsPlayed.get(tid) ?? 0) + 1);
			}
			const pHome = 0.5 + (map.awayTid - map.homeTid) / (4 * numTeams);
			const winnerTid = Math.random() < pHome ? map.homeTid : map.awayTid;
			return {
				tids: [map.homeTid, map.awayTid] as [number, number],
				winnerTid,
			};
		});
		recordResults(circuit, results);
		events.push(...advanceCircuit(circuit));
	}

	return { circuit, events, mapsPlayed, numDays };
};

const checkFinished = (circuit: MobaCircuit) => {
	assert.strictEqual(circuit.currentSlot, circuit.slots.length);
	assert.isDefined(circuit.champion);

	const ti = circuit.tournaments.at(-1)!;
	assert.strictEqual(ti.kind, "ti");
	if (ti.numPlayoffTeams >= 4) {
		assert.strictEqual(ti.playoffFormat, "doubleElim");
	}
	assert.strictEqual(ti.placements[0]!.tid, circuit.champion);

	for (const t of circuit.tournaments) {
		assert.strictEqual(t.status, "done", t.name);
		assert.isTrue(
			tournamentSeries(t).every((s) => s.done),
			`${t.name} has unfinished series`,
		);

		// Every team in the main event gets exactly one place, and the places cover 1 to numTeams
		const tids = t.placements.map((p) => p.tid);
		assert.strictEqual(new Set(tids).size, t.numTeams, t.name);
		const mainEvent = [...t.invited, ...t.qualified].slice(0, t.numTeams);
		assert.sameMembers(tids, mainEvent, t.name);
		const counts = new Map<string, number>();
		for (const p of t.placements) {
			counts.set(p.place, (counts.get(p.place) ?? 0) + 1);
		}
		for (const [place, count] of counts) {
			const [from, to] = parsePlace(place);
			assert.strictEqual(count, to - from + 1, `${t.name} ${place}`);
		}

		// Prize money adds up to the prize pool, give or take rounding
		const totalPrize = t.placements.reduce((sum, p) => sum + p.prize, 0);
		assert.closeTo(totalPrize, t.prizePool, t.numTeams);

		// Qualifier winners made it to the main event
		if (t.qualifier) {
			assert.strictEqual(t.qualified.length, t.qualifier.brackets.length);
		}
	}

	// No team plays in two tournaments at the same time
	for (const slot of circuit.slots) {
		const seen = new Set<number>();
		for (const id of slot) {
			const t = circuit.tournaments[id]!;
			for (const tid of [...t.invited, ...t.qualifierTids]) {
				assert.isFalse(seen.has(tid), `team ${tid} in two events`);
				seen.add(tid);
			}
		}
	}
};

describe("moba circuit", () => {
	test("single elimination places", () => {
		const bracket = makeSingleElim(range(8), { bestOf: 3, finalBestOf: 5 });
		assert.strictEqual(bracket.series.length, 7);
		// 1 vs 8, 4 vs 5, 2 vs 7, 3 vs 6
		assert.deepEqual(
			bracket.series.filter((s) => s.round === 1).map((s) => s.tids),
			[
				[0, 7],
				[3, 4],
				[1, 6],
				[2, 5],
			],
		);
	});

	test("double elimination plays out", () => {
		for (const n of [4, 8, 16]) {
			const bracket = makeDoubleElim(range(n), { bestOf: 3, finalBestOf: 5 });
			// Every team but the winner loses twice: 2n - 2 series, plus... a grand final with no reset means 2n - 2 series
			assert.strictEqual(bracket.series.length, 2 * n - 2);
			for (let i = 0; i < 100; i++) {
				const playable = bracket.series.find(
					(s) => !s.done && s.tids[0] !== null && s.tids[1] !== null,
				);
				if (!playable) {
					break;
				}
				while (!playable.done) {
					recordMap(playable, playable.tids[Math.random() < 0.5 ? 0 : 1]!);
				}
				propagate(bracket.series, playable);
			}
			assert.isTrue(bracket.series.every((s) => s.done));
		}
	});

	test("full season with 50 teams", () => {
		const totals: number[] = [];
		const days: number[] = [];
		for (let i = 0; i < 20; i++) {
			const { circuit, events, mapsPlayed, numDays } = simulate(50);
			checkFinished(circuit);
			assert.strictEqual(circuit.tier1.length, 20);
			assert.strictEqual(circuit.tier2.length, 30);
			assert.strictEqual(
				events.filter((e) => e.type === "slotDone").length,
				circuit.slots.length,
			);
			assert.strictEqual(events.at(-1)!.type, "circuitDone");

			const total = [...mapsPlayed.values()].reduce((a, b) => a + b, 0);
			totals.push(total / 50);
			days.push(numDays);
		}
		const avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
		console.log(
			`maps per team ${avg(totals).toFixed(1)} (${Math.min(...totals).toFixed(1)}-${Math.max(...totals).toFixed(1)}), days ${avg(days).toFixed(1)} (${Math.min(...days)}-${Math.max(...days)})`,
		);
	});

	test("smaller leagues", () => {
		for (const numTeams of [2, 3, 4, 5, 8, 10, 16, 20, 30, 31, 40]) {
			for (let i = 0; i < 30; i++) {
				const { circuit } = simulate(numTeams);
				checkFinished(circuit);
			}
		}
	});
});
