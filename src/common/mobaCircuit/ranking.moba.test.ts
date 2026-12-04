import { assert, describe, test } from "vitest";
import {
	advanceCircuit,
	createCircuit,
	getTournament,
	recordResults,
	scheduleDay,
} from "./circuit.ts";
import {
	addTournament,
	createRanking,
	updateForm,
	updateRanking,
} from "./ranking.ts";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const checkRanking = (teams: { points: number }[], numTeams: number) => {
	assert.strictEqual(teams.length, numTeams);
	assert.strictEqual(teams[0]!.points, 1000);
	for (let i = 1; i < teams.length; i++) {
		assert.isAtMost(teams[i]!.points, teams[i - 1]!.points);
		assert.isAtLeast(teams[i]!.points, 0);
	}
};

describe("moba world ranking", () => {
	test("starts from team strength", () => {
		const ranking = createRanking(
			range(10).map((tid) => ({ tid, strength: 50 + tid })),
		);
		assert.strictEqual(ranking.teams[0]!.tid, 9);
		assert.strictEqual(ranking.teams[0]!.points, 1000);
		assert.strictEqual(ranking.teams.at(-1)!.points, 0);
	});

	test("follows results over seasons", () => {
		const numTeams = 50;
		// Team 49 is the strongest at the start, but team 0 wins every map
		const ranking = createRanking(
			range(numTeams).map((tid) => ({ tid, strength: tid })),
		);

		for (let season = 2026; season < 2028; season++) {
			const circuit = createCircuit({ season, seedOrder: range(numTeams) });
			const maxPrizePool = Math.max(
				...circuit.tournaments.map((t) => t.prizePool),
			);
			const handle = (events: ReturnType<typeof advanceCircuit>) => {
				for (const event of events) {
					if (event.type === "tournamentDone") {
						addTournament(
							ranking,
							getTournament(circuit, event.tournamentId),
							season,
							maxPrizePool,
						);
					} else if (event.type === "slotDone") {
						ranking.globalSlot += 1;
						updateRanking(ranking);
						checkRanking(ranking.teams, numTeams);
					}
				}
			};

			handle(advanceCircuit(circuit));
			for (;;) {
				const maps = scheduleDay(circuit);
				if (maps.length === 0) {
					break;
				}
				const results = maps.map((map) => {
					const winnerTid = Math.min(map.homeTid, map.awayTid);
					updateForm(ranking, winnerTid, Math.max(map.homeTid, map.awayTid));
					return {
						tids: [map.homeTid, map.awayTid] as [number, number],
						winnerTid,
					};
				});
				recordResults(circuit, results);
				handle(advanceCircuit(circuit));
			}
		}

		assert.strictEqual(ranking.teams[0]!.tid, 0);
		const top5 = ranking.teams.slice(0, 5).map((row) => row.tid);
		assert.isTrue(
			top5.every((tid) => tid < 10),
			top5.join(","),
		);
		// Starting reputation is gone after two seasons
		assert.isFalse(ranking.achievements.some((a) => a.tournamentId < 0));
	});
});
