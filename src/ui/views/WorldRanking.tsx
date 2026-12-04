import useTitleBar from "../hooks/useTitleBar.tsx";
import { helpers } from "../util/helpers.ts";
import { useLocal } from "../util/local.ts";
import type { View } from "../../common/types.ts";
import { TeamName } from "./Tournaments.tsx";

const RankChange = ({
	prevRank,
	rank,
}: {
	prevRank: number | undefined;
	rank: number;
}) => {
	if (prevRank === undefined || prevRank === rank) {
		return <span className="text-body-secondary">-</span>;
	}
	if (prevRank > rank) {
		return <span className="text-success">▲{prevRank - rank}</span>;
	}
	return <span className="text-danger">▼{rank - prevRank}</span>;
};

const WorldRanking = ({ teams }: View<"worldRanking">) => {
	useTitleBar({
		title: "World Ranking",
	});

	const { season, userTid } = useLocal(["season", "userTid"]);

	if (!teams) {
		return (
			<p>
				The world ranking starts with the first season of tournaments, in the
				regular season.
			</p>
		);
	}

	return (
		<>
			<p className="text-body-secondary">
				The best team has 1000 points. Points come mostly from placings at
				recent events (bigger prize pools and stronger fields are worth more,
				and results fade out over about a year), and partly from form, a rating
				of map wins and losses that rewards beating strong teams. The ranking is
				updated after every tournament period and decides seeding and invites
				for the next season.
			</p>
			<div className="table-responsive">
				<table className="table table-sm table-striped table-hover">
					<thead>
						<tr>
							<th>#</th>
							<th title="Change since the last update">+/-</th>
							<th>Team</th>
							<th className="text-end">Points</th>
							<th className="text-end" title="Map based rating">
								Form
							</th>
							<th>Recent results</th>
						</tr>
					</thead>
					<tbody>
						{teams.map((row) => (
							<tr
								key={row.tid}
								className={row.tid === userTid ? "table-info" : undefined}
							>
								<td>{row.rank}</td>
								<td>
									<RankChange prevRank={row.prevRank} rank={row.rank} />
								</td>
								<td>
									<TeamName season={season} tid={row.tid} />
								</td>
								<td className="text-end fw-bold">{row.points}</td>
								<td className="text-end">{row.form}</td>
								<td className="small">
									{row.results.map((result, i) => (
										<span key={`${result.season}-${result.tournamentId}`}>
											{i > 0 ? ", " : null}
											{result.place}{" "}
											<a
												href={helpers.leagueUrl([
													"tournament",
													result.season,
													result.tournamentId,
												])}
											>
												{result.tournamentName}
											</a>
										</span>
									))}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</>
	);
};

export default WorldRanking;
