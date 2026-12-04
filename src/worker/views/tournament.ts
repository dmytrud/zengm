import { g } from "../util/index.ts";
import { defineView } from "../util/defineView.ts";
import { validateSeason } from "../util/processInputs.ts";
import { mobaCircuit } from "../core/index.ts";

export default defineView({
	id: "tournament",
	processInputs: (params: { season?: string; id?: string }) => {
		const id = Number.parseInt(params.id ?? "");
		return {
			season: validateSeason(params.season),
			id: Number.isNaN(id) ? 0 : id,
		};
	},
	load: async ({ inputs, updateEvents, prevInputs }) => {
		if (
			updateEvents.has("firstRun") ||
			updateEvents.has("newPhase") ||
			(inputs.season === g.get("season") && updateEvents.has("gameSim")) ||
			inputs.season !== prevInputs?.season ||
			inputs.id !== prevInputs?.id
		) {
			const circuit = await mobaCircuit.getCircuitForSeason(inputs.season);
			const tournament = circuit?.tournaments.find((t) => t.id === inputs.id);

			return {
				season: inputs.season,
				tournament,
				// For the other events played at the same time
				otherTournaments: circuit
					? circuit.tournaments
							.filter(
								(t) =>
									tournament &&
									t.slot === tournament.slot &&
									t.id !== tournament.id,
							)
							.map((t) => ({ id: t.id, name: t.name, tier: t.tier }))
					: [],
			};
		}
	},
});
