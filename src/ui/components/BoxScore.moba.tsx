import clsx from "clsx";
import { HEROES } from "../../common/mobaHeroes.ts";
import { POSITION_NAMES, POSITIONS } from "../../common/constants.moba.ts";
import { helpers } from "../util/helpers.ts";
import { PlayerNameLabels } from "./PlayerNameLabels.tsx";
import { teamsInDisplayOrder } from "../util/boxScoreDisplayOrder.ts";
import type { Position } from "../../common/types.moba.ts";

const heroName = (heroId: number | undefined) =>
	heroId === undefined ? "" : (HEROES[heroId]?.name ?? "?");

const ATTR_COLORS = {
	str: "#c0392b",
	agi: "#27ae60",
	int: "#2980b9",
	uni: "#8e44ad",
};

export const HeroName = ({ heroId }: { heroId: number | undefined }) => {
	if (heroId === undefined) {
		return null;
	}
	const hero = HEROES[heroId];
	if (!hero) {
		return <span>?</span>;
	}
	return (
		<span>
			<span
				className="d-inline-block rounded-circle me-1"
				style={{
					width: 8,
					height: 8,
					backgroundColor: ATTR_COLORS[hero.attr],
				}}
				title={hero.attr}
			/>
			{hero.name}
		</span>
	);
};

const roleOrder = (p: any) => {
	const index = POSITIONS.indexOf(p.role ?? p.pos);
	return index < 0 ? 99 : index;
};

const fmt = (x: number | undefined) =>
	x === undefined ? "" : helpers.numberWithCommas(Math.round(x));

const TeamTable = ({
	exhibition,
	picked,
	season,
	t,
	won,
}: {
	exhibition?: boolean;
	// Live game: heroes picked so far, so the box score doesn't spoil the draft
	picked?: Record<number, number>;
	season: number;
	t: any;
	won: boolean;
}) => {
	const players = (t.players as any[])
		.filter((p) => p.gp > 0 || p.hero !== undefined)
		.toSorted((a, b) => roleOrder(a) - roleOrder(b));
	const heroOf = (p: any) => (picked ? picked[p.pid] : p.hero);

	return (
		<div className="mb-3">
			<h2 className="d-flex align-items-center">
				{t.tid >= 0 ? (
					<a
						href={helpers.leagueUrl(["roster", `${t.abbrev}_${t.tid}`, season])}
					>
						{t.region} {t.name}
					</a>
				) : (
					`${t.region} ${t.name}`
				)}
				{won ? (
					<span className="badge text-bg-success ms-2 fs-6">Victory</span>
				) : null}
			</h2>
			<div className="table-responsive">
				<table className="table table-striped table-borderless table-sm table-hover">
					<thead>
						<tr>
							<th title="Role">Role</th>
							<th>Player</th>
							<th>Hero</th>
							<th title="Kills">K</th>
							<th title="Deaths">D</th>
							<th title="Assists">A</th>
							<th title="Last hits / Denies">LH/DN</th>
							<th title="Gold per minute">GPM</th>
							<th title="Experience per minute">XPM</th>
							<th title="Net worth">NW</th>
							<th title="Hero damage">HD</th>
							<th title="Tower damage">TD</th>
							<th title="Hero healing">HH</th>
							<th title="Seconds of disables">Stun</th>
							<th title="Observer / Sentry wards">Wards</th>
						</tr>
					</thead>
					<tbody>
						{players.map((p) => {
							const min = p.min > 0 ? p.min : 1;
							return (
								<tr key={p.pid}>
									<td title={POSITION_NAMES[(p.role ?? p.pos) as Position]}>
										{p.role ?? p.pos}
									</td>
									<td>
										<PlayerNameLabels
											injury={p.injury}
											pid={p.pid}
											skills={p.skills}
											legacyName={p.name}
											disableNameLink={exhibition}
											season={season}
										/>
									</td>
									<td>
										<HeroName heroId={heroOf(p)} />
									</td>
									<td>{p.k}</td>
									<td>{p.d}</td>
									<td>{p.a}</td>
									<td>
										{fmt(p.lh)}/{fmt(p.dn)}
									</td>
									<td>{fmt(p.gold / min)}</td>
									<td>{fmt(p.xp / min)}</td>
									<td>{fmt(p.nw)}</td>
									<td>{fmt(p.hd)}</td>
									<td>{fmt(p.td)}</td>
									<td>{fmt(p.hh)}</td>
									<td>{fmt(p.stun)}</td>
									<td>
										{p.obs}/{p.sen}
									</td>
								</tr>
							);
						})}
					</tbody>
					<tfoot>
						<tr>
							<th colSpan={3}>Total</th>
							<th>{t.k}</th>
							<th>{t.d}</th>
							<th>{t.a}</th>
							<th>{fmt(t.lh)}</th>
							<th>{fmt(t.gold / (t.min > 0 ? t.min : 1))}</th>
							<th />
							<th>{fmt(players.reduce((sum, p) => sum + (p.nw ?? 0), 0))}</th>
							<th>{fmt(t.hd)}</th>
							<th>{fmt(t.td)}</th>
							<th>{fmt(t.hh)}</th>
							<th />
							<th>{t.obs}</th>
						</tr>
					</tfoot>
				</table>
			</div>
		</div>
	);
};

const Draft = ({ teams }: { teams: [any, any] }) => {
	if (!teams[0].draft && !teams[1].draft) {
		return null;
	}

	return (
		<div className="mb-3">
			<h2>Draft</h2>
			<table
				className="table table-sm table-borderless"
				style={{ maxWidth: 900 }}
			>
				<tbody>
					{teams.map((t) => {
						const picks = (t.players as any[])
							.filter((p) => p.hero !== undefined)
							.toSorted((a, b) => roleOrder(a) - roleOrder(b));
						return (
							<tr key={t.tid}>
								<th className="text-nowrap">
									{t.abbrev}
									{t.draft?.firstPick ? (
										<span
											className="badge text-bg-secondary ms-1"
											title="First pick"
										>
											FP
										</span>
									) : null}
								</th>
								<td>
									<b>Picks:</b>{" "}
									{picks.map((p, i) => (
										<span key={p.pid}>
											{i > 0 ? ", " : null}
											<HeroName heroId={p.hero} />
										</span>
									))}
									<br />
									<span className="text-body-secondary">
										<b>Bans:</b>{" "}
										{(t.draft?.bans ?? [])
											.map((heroId: number) => heroName(heroId))
											.join(", ")}
									</span>
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
};

// Compact score for the top of the box score: kills, objectives, gold and map length
export const MobaScoreSummary = ({ boxScore }: { boxScore: any }) => {
	const teams = teamsInDisplayOrder(boxScore.teams as [any, any]);
	const min = teams[0].min ?? 0;

	return (
		<div className="mx-xs-auto text-center">
			<table className="table table-sm mb-2 mb-sm-0">
				<thead>
					<tr>
						<th />
						<th title="Kills">Kills</th>
						<th title="Towers destroyed">Towers</th>
						<th title="Barracks destroyed">Rax</th>
						<th title="Roshans killed">Rosh</th>
						<th title="Total gold earned">Gold</th>
						<th />
					</tr>
				</thead>
				<tbody>
					{teams.map((t) => (
						<tr key={t.tid}>
							<th>
								{t.tid >= 0 ? (
									<a
										href={helpers.leagueUrl([
											"roster",
											`${t.abbrev}_${t.tid}`,
											boxScore.season,
										])}
									>
										{t.abbrev}
									</a>
								) : (
									t.abbrev
								)}
							</th>
							<td className="fw-bold">{t.k}</td>
							<td>{t.tw}</td>
							<td>{t.rax}</td>
							<td>{t.rosh}</td>
							<td>
								{helpers.numberWithCommas(Math.round((t.gold ?? 0) / 1000))}k
							</td>
							<td
								className={clsx(
									t.pts > 0 ? "text-success fw-bold" : "text-body-secondary",
								)}
							>
								{boxScore.gameOver === false ? "" : t.pts > 0 ? "W" : "L"}
							</td>
						</tr>
					))}
				</tbody>
			</table>
			{min > 0 ? (
				<div className="text-body-secondary small">
					Map length {helpers.formatNumber(min, "minutes")}
				</div>
			) : null}
		</div>
	);
};

const BoxScore = ({
	boxScore,
}: {
	boxScore: any;
	Row: unknown;
	forceRowUpdate: boolean;
}) => {
	const teams = teamsInDisplayOrder(boxScore.teams as [any, any]);
	return (
		<div className="mb-3">
			{boxScore.moba ? null : <Draft teams={teams} />}
			{teams.map((t) => (
				<TeamTable
					key={t.tid}
					exhibition={boxScore.exhibition}
					picked={boxScore.moba?.picked}
					season={boxScore.season}
					t={t}
					won={
						boxScore.gameOver !== false &&
						t.pts > 0 &&
						t.pts > (teams.find((t2) => t2 !== t)?.pts ?? 0)
					}
				/>
			))}
		</div>
	);
};

export default BoxScore;
