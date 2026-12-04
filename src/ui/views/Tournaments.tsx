import useTitleBar from "../hooks/useTitleBar.tsx";
import { helpers } from "../util/helpers.ts";
import { useLocal } from "../util/local.ts";
import type { View } from "../../common/types.ts";

export const STATUS_TEXT = {
	upcoming: "Upcoming",
	qualifier: "Qualifier",
	groups: "Group stage",
	playoffs: "Playoffs",
	done: "Finished",
} as const;

export const FORMAT_TEXT = {
	swiss: "swiss groups",
	roundRobin: "round robin groups",
	gsl: "GSL groups",
	singleElim: "single elimination playoffs",
	doubleElim: "double elimination playoffs",
} as const;

// Thousands of dollars
export const formatPrize = (amount: number) =>
	helpers.formatCurrency(amount * 1000, "", 1);

export const TeamName = ({
	season,
	short,
	tid,
}: {
	season: number;
	short?: boolean;
	tid: number;
}) => {
	const { teamInfoCache, userTid } = useLocal(["teamInfoCache", "userTid"]);
	const t = teamInfoCache[tid];
	if (!t) {
		return <span>?</span>;
	}
	return (
		<a
			className={tid === userTid ? "fw-bold" : undefined}
			href={helpers.leagueUrl(["roster", `${t.abbrev}_${tid}`, season])}
		>
			{short ? t.abbrev : `${t.region} ${t.name}`}
		</a>
	);
};

const Tournaments = ({ circuit, season }: View<"tournaments">) => {
	useTitleBar({
		title: "Tournaments",
		jumpTo: true,
		jumpToSeason: season,
		dropdown: {
			fields: [{ key: "season", options: { type: "seasons" }, value: season }],
			view: "tournaments",
		},
	});

	const { userTid } = useLocal(["userTid"]);

	if (!circuit) {
		return (
			<p>
				There are no tournaments for this season yet. The circuit starts with
				the regular season.
			</p>
		);
	}

	const userResult = (t: (typeof circuit.tournaments)[number]) => {
		const placement = t.placements.find((p) => p.tid === userTid);
		if (placement) {
			return placement.place;
		}
		if (t.status === "done") {
			if (t.qualifierTids.includes(userTid)) {
				return "Lost in qualifier";
			}
			return null;
		}
		if (t.invited.includes(userTid)) {
			return "Invited";
		}
		if (t.qualifierTids.includes(userTid)) {
			if (t.status === "qualifier") {
				return "In qualifier";
			}
			return t.qualified.includes(userTid) ? "Qualified" : "Lost in qualifier";
		}
		return null;
	};

	return (
		<>
			{circuit.champion !== undefined ? (
				<div className="alert alert-success d-inline-block">
					<TeamName season={season} tid={circuit.champion} /> won The
					International and are the world champions!
				</div>
			) : null}

			<div className="row">
				<div className="col-xxl-8">
					<h2>Calendar</h2>
					<p className="text-body-secondary">
						Each period has a tier 1 event
						{circuit.hasTier2 ? " and a tier 2 event at the same time" : ""}.
						Teams not invited can play in the qualifier. Circuit points decide
						invites to the majors and The International.
					</p>
					<div className="table-responsive">
						<table className="table table-sm table-striped table-hover">
							<thead>
								<tr>
									<th>Period</th>
									<th>Event</th>
									<th>Format</th>
									<th className="text-end">Prize pool</th>
									<th>Status</th>
									<th>Your team</th>
								</tr>
							</thead>
							<tbody>
								{circuit.tournaments.map((t) => {
									const current =
										t.slot === circuit.currentSlot && t.status !== "done";
									const big = t.kind !== "operator";
									return (
										<tr
											key={t.id}
											className={current ? "table-info" : undefined}
										>
											<td>{t.period}</td>
											<td>
												<a
													className={big ? "fw-bold" : undefined}
													href={helpers.leagueUrl(["tournament", season, t.id])}
												>
													{t.name}
												</a>
												{t.tier === 2 ? (
													<span className="badge text-bg-secondary ms-1">
														Tier 2
													</span>
												) : null}
											</td>
											<td className="small">
												{t.numTeams} teams
												{t.qualifierSlots > 0
													? ` (${t.qualifierSlots} from qualifier)`
													: ""}
												, {FORMAT_TEXT[t.groupFormat]},{" "}
												{FORMAT_TEXT[t.playoffFormat]}
											</td>
											<td className="text-end">{formatPrize(t.prizePool)}</td>
											<td>
												{t.status === "done" && t.placements[0] ? (
													<>
														Won by{" "}
														<TeamName
															season={season}
															tid={t.placements[0].tid}
														/>
													</>
												) : (
													STATUS_TEXT[t.status]
												)}
											</td>
											<td>{userResult(t)}</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				</div>
				<div className="col-xxl-4">
					<h2>Circuit points</h2>
					<div className="table-responsive">
						<table className="table table-sm table-striped table-hover">
							<thead>
								<tr>
									<th>#</th>
									<th>Team</th>
									{circuit.hasTier2 ? <th>Tier</th> : null}
									<th className="text-end">Points</th>
									<th className="text-end" title="Events won">
										Won
									</th>
									<th className="text-end">Prize money</th>
								</tr>
							</thead>
							<tbody>
								{circuit.ranking.map((row, i) => (
									<tr
										key={row.tid}
										className={row.tid === userTid ? "table-info" : undefined}
									>
										<td>{i + 1}</td>
										<td>
											<TeamName season={season} tid={row.tid} />
										</td>
										{circuit.hasTier2 ? <td>{row.tier}</td> : null}
										<td className="text-end">{row.points}</td>
										<td className="text-end">{row.titles}</td>
										<td className="text-end">{formatPrize(row.prize)}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</div>
			</div>
		</>
	);
};

export default Tournaments;
