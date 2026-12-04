import { g } from "../util/index.ts";
import { defineView } from "../util/defineView.ts";
import { validateSeasonOnly } from "../util/processInputs.ts";
import { mobaCircuit } from "../core/index.ts";
import { rankTeams } from "../../common/mobaCircuit/circuit.ts";

export default defineView({
	id: "tournaments",
	processInputs: validateSeasonOnly,
	load: async ({ inputs, updateEvents, prevInputs }) => {
		if (
			updateEvents.has("firstRun") ||
			updateEvents.has("newPhase") ||
			(inputs.season === g.get("season") && updateEvents.has("gameSim")) ||
			inputs.season !== prevInputs?.season
		) {
			const circuit = await mobaCircuit.getCircuitForSeason(inputs.season);

			if (!circuit) {
				return {
					season: inputs.season,
					circuit: undefined,
				};
			}

			// The list doesn't need every series, so leave them out to keep this small
			const tournaments = circuit.tournaments.map((t) => ({
				id: t.id,
				name: t.name,
				kind: t.kind,
				tier: t.tier,
				period: t.period,
				slot: t.slot,
				status: t.status,
				numTeams: t.numTeams,
				qualifierSlots: t.qualifierSlots,
				groupFormat: t.groupFormat,
				playoffFormat: t.playoffFormat,
				prizePool: t.prizePool,
				invited: t.invited,
				qualifierTids: t.qualifierTids,
				qualified: t.qualified,
				placements: t.placements,
			}));

			const ranking = rankTeams(circuit).map((tid) => ({
				tid,
				points: circuit.points[tid] ?? 0,
				prize: circuit.prizes[tid] ?? 0,
				tier: circuit.tier1.includes(tid) ? 1 : 2,
				titles: circuit.tournaments.filter(
					(t) => t.status === "done" && t.placements[0]?.tid === tid,
				).length,
			}));

			return {
				season: inputs.season,
				circuit: {
					champion: circuit.champion,
					currentSlot: circuit.currentSlot,
					numSlots: circuit.slots.length,
					hasTier2: circuit.tier2.length > 0,
					ranking,
					tournaments,
				},
			};
		}
	},
});
