import { g } from "../../../worker/util/index.ts";
import type { GamePlayer } from "../../../common/types.ts";
import { PHASE } from "../../../common/constants.ts";

// Big maps: lots of kills, assists or farm, or a flawless game
const checkStatisticalFeat = (p: GamePlayer) => {
	const s = p.stat;
	const feats: Record<string, number> = {};
	const gpm = s.min > 0 ? s.gold / s.min : 0;

	if (s.k >= 15) {
		feats.kills = s.k;
	}
	if (s.a >= 30) {
		feats.assists = s.a;
	}
	if (s.d === 0 && s.k + s.a >= 15) {
		feats.kills = s.k;
		feats.assists = s.a;
		feats.deaths = 0;
	}
	if (gpm >= 900) {
		feats["gold per minute"] = Math.round(gpm);
	}
	if (s.lh >= 700) {
		feats["last hits"] = s.lh;
	}

	if (Object.keys(feats).length > 0) {
		const score = Math.round(
			10 + s.k + s.a / 3 + (g.get("phase") === PHASE.PLAYOFFS ? 10 : 0),
		);
		return { feats, score };
	}
	return { score: 0 };
};

export default checkStatisticalFeat;
