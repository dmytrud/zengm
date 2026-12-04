import { g } from "../util/index.ts";
import { defineView } from "../util/defineView.ts";
import { validateSeason } from "../util/processInputs.ts";
import { mobaCircuit } from "../core/index.ts";
import {
	currentTournamentOfTeam,
	getTournament,
} from "../../common/mobaCircuit/circuit.ts";
import type {
	MobaCircuit,
	Tournament,
} from "../../common/mobaCircuit/types.ts";

// The user's team's event if they are in one, otherwise the biggest event being played, otherwise the last one played
const findCurrentTournament = (circuit: MobaCircuit) => {
	const userTournament = currentTournamentOfTeam(circuit, g.get("userTid"));
	if (userTournament) {
		return userTournament;
	}
	const slot = circuit.slots[circuit.currentSlot];
	if (slot && slot.length > 0) {
		return getTournament(circuit, slot[0]!);
	}
	return circuit.tournaments.findLast((t) => t.status === "done");
};

export default defineView({
	id: "tournament",
	processInputs: (params: { season?: string; id?: string }) => {
		const id = Number.parseInt(params.id ?? "");
		return {
			season: validateSeason(params.season),
			// No id means the tournament being played now
			id: Number.isNaN(id) ? undefined : id,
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
			let tournament: Tournament | undefined;
			if (circuit) {
				if (inputs.id === undefined) {
					tournament = findCurrentTournament(circuit);
				} else {
					tournament = circuit.tournaments.find((t) => t.id === inputs.id);
				}
			}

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
