import { g, helpers } from "../../util/index.ts";
import type { InjuriesSetting, PlayerInjury } from "../../../common/types.ts";
import { healthEffect } from "../../../common/budgetLevels.ts";
import { defaultInjuries } from "../../util/defaultInjuries.ts";
import { realGauss, uniform } from "../../../common/random.ts";

let prevInjuries: InjuriesSetting | undefined;

let cumSums: number[] = [];

const injury = (healthLevel: number): PlayerInjury => {
	const injuries = g.get("injuries") ?? defaultInjuries;

	if (injuries !== prevInjuries) {
		cumSums = [];

		for (const [i, injury] of injuries.entries()) {
			cumSums[i] = injury.frequency;
			if (i > 0) {
				cumSums[i] += cumSums[i - 1]!;
			}
		}

		prevInjuries = injuries;
	}

	const rand = uniform(0, cumSums.at(-1)!);
	const i = cumSums.findIndex((cs) => cs >= rand);
	// Lots of randomness in how long an injury lasts. Usually close to the typical length, sometimes a quick recovery, sometimes complications make it much longer.
	let durationFactor = helpers.bound(Math.exp(realGauss(0, 0.55)), 0.15, 3);
	if (Math.random() < 0.05) {
		// Complications
		durationFactor *= uniform(1.5, 2.5);
	}
	const gamesRemaining = Math.round(
		(1 + healthEffect(healthLevel)) * durationFactor * injuries[i]!.games,
	);

	return {
		type: injuries[i]!.name,
		gamesRemaining: helpers.bound(gamesRemaining, 0, Infinity),
	};
};

export default injury;
