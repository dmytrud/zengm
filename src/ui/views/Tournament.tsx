import clsx from "clsx";
import useTitleBar from "../hooks/useTitleBar.tsx";
import { helpers } from "../util/helpers.ts";
import { useLocal } from "../util/local.ts";
import type { View } from "../../common/types.ts";
import type {
	BracketStage,
	GroupStage,
	Series,
} from "../../common/mobaCircuit/types.ts";
import {
	roundRobinTable,
	swissRecords,
} from "../../common/mobaCircuit/groups.ts";
import {
	FORMAT_TEXT,
	STATUS_TEXT,
	TeamName,
	formatPrize,
} from "./Tournaments.tsx";

const SeriesBox = ({
	season,
	series,
	showLabel,
}: {
	season: number;
	series: Series;
	showLabel?: boolean;
}) => {
	const { userTid } = useLocal(["userTid"]);
	const started = series.wins[0] + series.wins[1] > 0 || series.done;

	return (
		<div className="border rounded mb-2 bg-body" style={{ minWidth: 150 }}>
			{showLabel ? (
				<div className="px-2 small text-body-secondary border-bottom">
					{series.label}
				</div>
			) : null}
			{([0, 1] as const).map((slot) => {
				const tid = series.tids[slot];
				const won = series.done && series.winner === slot;
				const lost =
					series.done && series.winner !== undefined && series.winner !== slot;
				return (
					<div
						key={slot}
						className={clsx(
							"d-flex justify-content-between px-2",
							won && "fw-bold",
							lost && "text-body-secondary",
							tid !== null && tid === userTid && "table-info",
						)}
					>
						<span className="text-truncate">
							{tid === null ? (
								<span className="text-body-secondary">TBD</span>
							) : (
								<TeamName season={season} short tid={tid} />
							)}
						</span>
						<span className="ms-3">{started ? series.wins[slot] : ""}</span>
					</div>
				);
			})}
			<div className="px-2 small text-body-secondary">
				Bo{series.bestOf}
				{series.done && series.winner === undefined ? ", draw" : ""}
			</div>
		</div>
	);
};

// Series in columns, one column per round
const Rounds = ({ season, series }: { season: number; series: Series[] }) => {
	const rounds = new Map<number, Series[]>();
	for (const s of series) {
		rounds.set(s.round, [...(rounds.get(s.round) ?? []), s]);
	}
	const sortedRounds = [...rounds.entries()].sort((a, b) => a[0] - b[0]);

	return (
		<div className="d-flex gap-3 overflow-auto mb-3">
			{sortedRounds.map(([round, roundSeries]) => (
				<div
					key={round}
					className="d-flex flex-column justify-content-around"
					style={{ minWidth: 160 }}
				>
					<div className="fw-bold small mb-1">{roundSeries[0]!.label}</div>
					{roundSeries.map((s) => (
						<SeriesBox key={s.id} season={season} series={s} />
					))}
				</div>
			))}
		</div>
	);
};

const Bracket = ({
	bracket,
	season,
}: {
	bracket: BracketStage;
	season: number;
}) => {
	if (bracket.type === "singleElim") {
		return <Rounds season={season} series={bracket.series} />;
	}

	return (
		<>
			<h3 className="h5">Upper bracket</h3>
			<Rounds
				season={season}
				series={bracket.series.filter((s) => s.round < 100)}
			/>
			<h3 className="h5">Lower bracket</h3>
			<Rounds
				season={season}
				series={bracket.series.filter((s) => s.round >= 100 && s.round < 200)}
			/>
			<Rounds
				season={season}
				series={bracket.series.filter((s) => s.round >= 200)}
			/>
		</>
	);
};

const GroupStageView = ({
	groups,
	season,
}: {
	groups: GroupStage;
	season: number;
}) => {
	const { userTid } = useLocal(["userTid"]);

	if (groups.type === "swiss") {
		const { records } = swissRecords(groups);
		const rows = groups.tids
			.map((tid) => ({ tid, ...records.get(tid)! }))
			.sort((a, b) => b.wins - a.wins || a.losses - b.losses);
		return (
			<>
				<p className="text-body-secondary">
					Swiss system: {groups.winsToAdvance} series wins to advance,{" "}
					{groups.lossesToEliminate} losses and you're out. Teams play opponents
					with the same record. Matches that decide advancement or elimination
					are Bo{groups.bestOf}, the rest are Bo1.
				</p>
				<div className="row">
					<div className="col-md-4 col-lg-3">
						<table className="table table-sm table-striped">
							<thead>
								<tr>
									<th>Team</th>
									<th>Record</th>
									<th />
								</tr>
							</thead>
							<tbody>
								{rows.map((row) => (
									<tr
										key={row.tid}
										className={row.tid === userTid ? "table-info" : undefined}
									>
										<td>
											<TeamName season={season} tid={row.tid} />
										</td>
										<td>
											{row.wins}-{row.losses}
										</td>
										<td>
											{row.wins >= groups.winsToAdvance ? (
												<span className="text-success">Advanced</span>
											) : row.losses >= groups.lossesToEliminate ? (
												<span className="text-danger">Out</span>
											) : null}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
					<div className="col-md-8 col-lg-9">
						<Rounds season={season} series={groups.rounds.flat()} />
					</div>
				</div>
			</>
		);
	}

	if (groups.type === "gsl") {
		return (
			<>
				<p className="text-body-secondary">
					GSL groups of 4: the winners of the opening matches play for first
					place, the losers play to stay alive, and the decider match gives the
					last spot. Top 2 advance.
				</p>
				{groups.groups.map((group) => (
					<div key={group.name}>
						<h3 className="h5">Group {group.name}</h3>
						<Rounds season={season} series={group.series} />
					</div>
				))}
			</>
		);
	}

	return (
		<>
			<p className="text-body-secondary">
				Round robin, every series is Bo2 so draws are possible. Ranked by maps
				won. Top {groups.advancePerGroup} of each group advance.
			</p>
			<div className="row">
				{groups.groups.map((group) => {
					const table = roundRobinTable(group.tids, group.series);
					return (
						<div key={group.name} className="col-lg-6 mb-3">
							<h3 className="h5">Group {group.name}</h3>
							<table className="table table-sm table-striped">
								<thead>
									<tr>
										<th>#</th>
										<th>Team</th>
										<th title="Series won-drawn-lost">W-D-L</th>
										<th>Maps</th>
									</tr>
								</thead>
								<tbody>
									{table.map((row, i) => (
										<tr
											key={row.tid}
											className={clsx(
												row.tid === userTid && "table-info",
												i === groups.advancePerGroup - 1 &&
													"border-bottom border-success",
											)}
										>
											<td>{i + 1}</td>
											<td>
												<TeamName season={season} tid={row.tid} />
											</td>
											<td>
												{row.seriesWon}-{row.seriesDrawn}-{row.seriesLost}
											</td>
											<td>
												{row.mapsWon}-{row.mapsLost}
											</td>
										</tr>
									))}
								</tbody>
							</table>
							<Rounds season={season} series={group.series} />
						</div>
					);
				})}
			</div>
		</>
	);
};

const Tournament = ({
	otherTournaments,
	season,
	tournament: t,
}: View<"tournament">) => {
	useTitleBar({
		title: t ? t.name : "Tournament",
		jumpTo: true,
		jumpToSeason: season,
	});

	const { userTid } = useLocal(["userTid"]);

	if (!t) {
		return (
			<p>
				Tournament not found. See the{" "}
				<a href={helpers.leagueUrl(["tournaments", season])}>
					list of tournaments
				</a>
				.
			</p>
		);
	}

	return (
		<>
			<p>
				<a href={helpers.leagueUrl(["tournaments", season])}>
					« All tournaments
				</a>
				{otherTournaments.map((other) => (
					<span key={other.id}>
						{" | "}
						<a href={helpers.leagueUrl(["tournament", season, other.id])}>
							{other.name}
						</a>{" "}
						(at the same time, tier {other.tier})
					</span>
				))}
			</p>
			<p>
				{season} {t.period} · Tier {t.tier} · {STATUS_TEXT[t.status]} ·{" "}
				{t.numTeams} teams
				{t.qualifierSlots > 0
					? `, ${t.qualifierSlots} from the qualifier`
					: ""}{" "}
				· {FORMAT_TEXT[t.groupFormat]} · {FORMAT_TEXT[t.playoffFormat]} · Prize
				pool {formatPrize(t.prizePool)}
			</p>

			{t.placements.length > 0 && t.status === "done" ? (
				<>
					<h2>Results</h2>
					<div className="table-responsive" style={{ maxWidth: 600 }}>
						<table className="table table-sm table-striped">
							<thead>
								<tr>
									<th>Place</th>
									<th>Team</th>
									<th className="text-end">Points</th>
									<th className="text-end">Prize</th>
								</tr>
							</thead>
							<tbody>
								{t.placements.map((p) => (
									<tr
										key={p.tid}
										className={p.tid === userTid ? "table-info" : undefined}
									>
										<td>{p.place}</td>
										<td>
											<TeamName season={season} tid={p.tid} />
										</td>
										<td className="text-end">{p.points}</td>
										<td className="text-end">{formatPrize(p.prize)}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			) : null}

			{t.playoffs ? (
				<>
					<h2>Playoffs</h2>
					<Bracket bracket={t.playoffs} season={season} />
				</>
			) : null}

			{t.groups ? (
				<>
					<h2>Group stage</h2>
					<GroupStageView groups={t.groups} season={season} />
				</>
			) : null}

			{t.qualifier ? (
				<>
					<h2>Qualifier</h2>
					<p className="text-body-secondary">
						The winner of each bracket goes to the main event.
					</p>
					{t.qualifier.brackets.map((bracket, i) => (
						<div key={i}>
							<h3 className="h5">Qualifier {i + 1}</h3>
							<Bracket bracket={bracket} season={season} />
						</div>
					))}
				</>
			) : null}

			{t.status === "upcoming" ? (
				<p>
					This tournament has not started yet. Invites go out when it starts.
				</p>
			) : null}

			{t.invited.length > 0 ? (
				<>
					<h2>Teams</h2>
					<p>
						<b>Invited:</b>{" "}
						{t.invited.map((tid, i) => (
							<span key={tid}>
								{i > 0 ? ", " : null}
								<TeamName season={season} tid={tid} />
							</span>
						))}
					</p>
					{t.qualified.length > 0 ? (
						<p>
							<b>Qualified:</b>{" "}
							{t.qualified.map((tid, i) => (
								<span key={tid}>
									{i > 0 ? ", " : null}
									<TeamName season={season} tid={tid} />
								</span>
							))}
						</p>
					) : null}
				</>
			) : null}
		</>
	);
};

export default Tournament;
