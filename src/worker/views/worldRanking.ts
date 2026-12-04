import { defineView } from "../util/defineView.ts";
import { mobaCircuit } from "../core/index.ts";

export default defineView({
	id: "worldRanking",
	processInputs: () => ({}),
	load: async ({ updateEvents }) => {
		if (
			updateEvents.has("firstRun") ||
			updateEvents.has("newPhase") ||
			updateEvents.has("gameSim")
		) {
			const ranking = mobaCircuit.getRanking();
			if (!ranking) {
				return {
					teams: undefined,
				};
			}

			const teams = ranking.teams.map((row, i) => {
				// Best results that still count, best first
				const results = ranking.achievements
					.filter((a) => a.tid === row.tid && a.tournamentId >= 0)
					.sort((a, b) => b.globalSlot - a.globalSlot || b.value - a.value)
					.slice(0, 4)
					.map((a) => ({
						season: a.season,
						tournamentId: a.tournamentId,
						tournamentName: a.tournamentName,
						place: a.place,
					}));

				return {
					tid: row.tid,
					rank: i + 1,
					prevRank: row.prevRank,
					points: row.points,
					form: Math.round(ranking.form[row.tid] ?? 1500),
					results,
				};
			});

			return {
				teams,
			};
		}
	},
});
