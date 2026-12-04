import { helpers } from "../../util/helpers.ts";
import type { RatingKey } from "../../../common/types.moba.ts";
import { ratingsGradientStyle } from "./ratingsGradientStyle.ts";
import { MOBA_POPOVER_STATS } from "../../../common/constants.moba.ts";

type Props = {
	ratings?: {
		pos: string;
		ovr: number;
		pot: number;
	} & Record<RatingKey, number>;
	stats: any;
	type?: "career" | "current" | "draft" | number;
	challengeNoRatings: boolean;
};

const RATING_COLUMNS: [string, RatingKey][][] = [
	[
		["Mec", "mech"],
		["Ref", "spd"],
		["Sta", "endu"],
		["Frm", "farm"],
	],
	[
		["Lan", "lane"],
		["HP", "hp"],
		["Awr", "awr"],
		["Dec", "dec"],
	],
	[
		["TF", "tf"],
		["Vis", "vis"],
		["Com", "com"],
	],
];

const RatingsStats = ({ challengeNoRatings, ratings, stats, type }: Props) => {
	const seasonPrefix =
		typeof type === "number" ? `${type} ` : type === "career" ? "Peak " : "";
	const seasonPrefix2 =
		type === "career" || type === "draft" ? "Career " : seasonPrefix;

	let ratingsBlock;

	if (challengeNoRatings) {
		ratingsBlock = null;
	} else if (ratings) {
		ratingsBlock = (
			<div className="row mb-2">
				{RATING_COLUMNS.map((column, i) => (
					<div className="col-4" key={i}>
						{i === 0 ? <b>{seasonPrefix}Ratings</b> : null}
						{i === 1 ? (
							<span style={ratingsGradientStyle(ratings.ovr)}>
								Ovr: {ratings.ovr}
							</span>
						) : null}
						{i === 2 ? (
							<span style={ratingsGradientStyle(ratings.pot)}>
								Pot: {Math.round(ratings.pot)}
							</span>
						) : null}
						{column.map(([label, key]) => (
							<div key={key}>
								<span style={ratingsGradientStyle(ratings[key])}>
									{label}: {ratings[key]}
								</span>
							</div>
						))}
					</div>
				))}
			</div>
		);
	} else {
		ratingsBlock = (
			<div className="row mb-2">
				<div className="col-12">
					<b>{seasonPrefix}Ratings</b>
					<br />
					<br />
					<br />
					<br />
					<br />
				</div>
			</div>
		);
	}

	let statsBlock;

	if (stats) {
		const columns = [
			MOBA_POPOVER_STATS.slice(0, 3),
			MOBA_POPOVER_STATS.slice(3, 6),
			MOBA_POPOVER_STATS.slice(6, 9),
		];
		statsBlock = (
			<div className="row">
				{columns.map((column, i) => (
					<div className="col-4" key={i}>
						{i === 0 ? <b>{seasonPrefix2}Stats</b> : <br />}
						{column.map(([label, key]) => (
							<div key={key}>
								{label}: {helpers.roundStat(stats[key], key)}
							</div>
						))}
					</div>
				))}
			</div>
		);
	} else {
		statsBlock = (
			<div className="row mt-2">
				<div className="col-12">
					<b>{seasonPrefix2}Stats</b>
					<br />
					<br />
					<br />
					<br />
				</div>
			</div>
		);
	}

	return (
		<>
			{ratingsBlock}
			{statsBlock}
		</>
	);
};

export default RatingsStats;
