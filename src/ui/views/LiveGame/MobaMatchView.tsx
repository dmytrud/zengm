import clsx from "clsx";
import { HEROES } from "../../../common/mobaHeroes.ts";
import { POSITION_NAMES, POSITIONS } from "../../../common/constants.moba.ts";
import type { Position } from "../../../common/types.moba.ts";
import type { MobaLiveState } from "../../util/LiveGamePlayback.moba.tsx";
import { helpers } from "../../util/helpers.ts";

// Live view of a map: scoreboard, minimap with heroes and buildings, both lineups and the gold lead over time

export const SIDE_COLORS = ["#2fbf71", "#e5484d"] as const;

type Lane = "top" | "mid" | "bottom";
type Point = [number, number];

// From the first team's base (bottom left) to the second team's base (top right)
const LANE_PATHS: Record<Lane, Point[]> = {
	top: [
		[9, 80],
		[9, 9],
		[80, 9],
	],
	mid: [
		[19, 81],
		[81, 19],
	],
	bottom: [
		[20, 91],
		[91, 91],
		[91, 20],
	],
};
const LANES: Lane[] = ["top", "mid", "bottom"];
const BASES: [Point, Point] = [
	[9, 91],
	[91, 9],
];
const FOUNTAINS: [Point, Point] = [
	[4, 96],
	[96, 4],
];
const ROSHAN: Point = [35, 40];

const lanePoint = (lane: Lane, f: number): Point => {
	const points = LANE_PATHS[lane];
	const lengths = points
		.slice(1)
		.map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]));
	const total = lengths.reduce((a, b) => a + b, 0);
	let remaining = helpers.bound(f, 0, 1) * total;
	for (let i = 0; i < lengths.length; i++) {
		const length = lengths[i]!;
		if (remaining <= length || i === lengths.length - 1) {
			const a = points[i]!;
			const b = points[i + 1]!;
			const r = length > 0 ? remaining / length : 0;
			return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
		}
		remaining -= length;
	}
	return points.at(-1)!;
};

// Where tier 1, 2, 3 towers and barracks of each team stand, as a fraction of the way along the lane
const TOWER_F: [number[], number[]] = [
	[0.4, 0.27, 0.15],
	[0.6, 0.73, 0.85],
];
const RAX_F = [0.07, 0.93];

// Deterministic small offset per hero, so tokens don't sit on top of each other
const jitter = (pid: number, minute: number, size: number): Point => {
	const a = Math.sin(pid * 12.9898 + minute * 0.71) * 43758.5453;
	const b = Math.sin(pid * 78.233 + minute * 1.37) * 12345.6789;
	return [(a - Math.floor(a) - 0.5) * size, (b - Math.floor(b) - 0.5) * size];
};

const towersLeft = (map: MobaLiveState["map"], t: number, lane: Lane) =>
	map[t]![LANES.indexOf(lane)]!;

// How far the first team has pushed in a lane, 0 to 1
const laneFront = (map: MobaLiveState["map"], lane: Lane) => {
	const lost0 = 3 - towersLeft(map, 0, lane);
	const lost1 = 3 - towersLeft(map, 1, lane);
	return helpers.bound(0.5 + 0.11 * (lost1 - lost0), 0.12, 0.88);
};

const LANING_LANES: [Record<string, Lane>, Record<string, Lane>] = [
	{ P1: "bottom", P5: "bottom", P2: "mid", P3: "top", P4: "top" },
	{ P1: "top", P5: "top", P2: "mid", P3: "bottom", P4: "bottom" },
];

const JUNGLES: [Point[], Point[]] = [
	[
		[30, 66],
		[52, 76],
		[24, 50],
	],
	[
		[70, 34],
		[48, 24],
		[76, 50],
	],
];

const heroPosition = ({
	moba,
	pid,
	role,
	t,
}: {
	moba: MobaLiveState;
	pid: number;
	role: string;
	t: 0 | 1;
}): Point => {
	const { map, minute, last } = moba;
	const sign = t === 0 ? -1 : 1;

	if (!moba.draftDone || (moba.deadUntil[pid] ?? -1) > minute) {
		const [jx, jy] = jitter(pid, 0, 5);
		return [FOUNTAINS[t][0] + jx, FOUNTAINS[t][1] + jy];
	}

	const atLane = (lane: Lane, back: number, spread: number): Point => {
		const f = laneFront(map, lane) + sign * back;
		const [x, y] = lanePoint(lane, f);
		const [jx, jy] = jitter(pid, minute, spread);
		return [x + jx, y + jy];
	};

	// Something just happened: heroes go there
	if (last && last.time >= minute - 0 && minute > 0) {
		const { kind } = last;
		if (kind === "roshan") {
			const [jx, jy] = jitter(pid, minute, 9);
			return [ROSHAN[0] + jx + sign * 4, ROSHAN[1] + jy - sign * 4];
		}
		if (kind === "teamfight" || kind === "rax" || kind === "ancient") {
			const lane = (last.lane as Lane | undefined) ?? LANES[minute % 3]!;
			if (kind === "ancient") {
				const base = BASES[last.t === 0 ? 1 : 0];
				const [jx, jy] = jitter(pid, minute, 10);
				return [base[0] + jx, base[1] + jy];
			}
			return atLane(lane, 0.03, 9);
		}
		if (kind === "tower" && last.lane) {
			// The pushing team is at the tower, the other team only sometimes
			if (last.t === t || jitter(pid, minute, 1)[0] > 0) {
				return atLane(last.lane as Lane, last.t === t ? 0.02 : -0.04, 7);
			}
		}
	}

	if (minute <= 10) {
		const lane = LANING_LANES[t][role] ?? "mid";
		const back = role === "P4" || role === "P5" ? 0.04 : 0.02;
		return atLane(lane, back, 4);
	}

	// Mid game: cores farm, supports roam and group
	if (role === "P1") {
		return atLane(LANING_LANES[t].P1!, 0.03, 5);
	}
	if (role === "P2") {
		return atLane("mid", 0.04, 5);
	}
	if (role === "P3") {
		return atLane(LANING_LANES[t].P3!, 0.03, 5);
	}
	const jungle = JUNGLES[t][(minute + (role === "P4" ? 1 : 0)) % 3]!;
	const [jx, jy] = jitter(pid, minute, 6);
	return [jungle[0] + jx, jungle[1] + jy];
};

const initials = (name: string) =>
	name
		.split(" ")
		.map((word) => word[0])
		.join("")
		.slice(0, 2)
		.toUpperCase();

const Building = ({
	alive,
	point,
	size,
	t,
	shape,
}: {
	alive: boolean;
	point: Point;
	size: number;
	t: 0 | 1;
	shape: "square" | "rax" | "ancient";
}) => {
	const fill = alive ? SIDE_COLORS[t] : "#3a4048";
	if (shape === "ancient") {
		return (
			<g transform={`translate(${point[0]} ${point[1]}) rotate(45)`}>
				<rect
					x={-size / 2}
					y={-size / 2}
					width={size}
					height={size}
					fill={fill}
					stroke={alive ? "#fff" : "#555"}
					strokeWidth={0.5}
					opacity={alive ? 1 : 0.6}
				/>
			</g>
		);
	}
	const w = shape === "rax" ? size * 1.6 : size;
	return (
		<g>
			<rect
				x={point[0] - w / 2}
				y={point[1] - size / 2}
				width={w}
				height={size}
				rx={0.3}
				fill={fill}
				stroke={alive ? "rgba(255,255,255,0.8)" : "#555"}
				strokeWidth={0.3}
				opacity={alive ? 1 : 0.55}
			/>
			{!alive ? (
				<path
					d={`M${point[0] - size / 2} ${point[1] - size / 2}L${point[0] + size / 2} ${point[1] + size / 2}M${point[0] + size / 2} ${point[1] - size / 2}L${point[0] - size / 2} ${point[1] + size / 2}`}
					stroke="#777"
					strokeWidth={0.35}
				/>
			) : null}
		</g>
	);
};

const EVENT_COLORS: Record<string, string> = {
	teamfight: "#ff5c5c",
	pickoff: "#ff8f5c",
	laneKill: "#ff8f5c",
	firstBlood: "#ff3030",
	roshan: "#b07cff",
	tower: "#ffb020",
	rax: "#ffb020",
	ancient: "#ffffff",
};

const MiniMap = ({
	moba,
	teams,
	userTid,
}: {
	moba: MobaLiveState;
	teams: [any, any];
	userTid: number | undefined;
}) => {
	const { map, last, minute } = moba;

	let flash: Point | undefined;
	if (last && last.time === minute && EVENT_COLORS[last.kind]) {
		if (last.kind === "roshan") {
			flash = ROSHAN;
		} else if (last.kind === "ancient") {
			flash = BASES[last.t === 0 ? 1 : 0];
		} else if (last.lane) {
			flash = lanePoint(last.lane as Lane, laneFront(map, last.lane as Lane));
		} else {
			flash = lanePoint(LANES[minute % 3]!, laneFront(map, LANES[minute % 3]!));
		}
	}

	return (
		<svg viewBox="0 0 100 100" className="moba-minimap">
			<defs>
				<radialGradient id="moba-base-0">
					<stop offset="0%" stopColor={SIDE_COLORS[0]} stopOpacity={0.35} />
					<stop offset="100%" stopColor={SIDE_COLORS[0]} stopOpacity={0} />
				</radialGradient>
				<radialGradient id="moba-base-1">
					<stop offset="0%" stopColor={SIDE_COLORS[1]} stopOpacity={0.35} />
					<stop offset="100%" stopColor={SIDE_COLORS[1]} stopOpacity={0} />
				</radialGradient>
			</defs>
			<rect x={0} y={0} width={100} height={100} fill="#16211b" />
			<polygon points="0,0 100,100 0,100" fill="#1a2a1f" />
			<polygon points="0,0 100,0 100,100" fill="#2a1d1e" />
			<circle cx={10} cy={90} r={24} fill="url(#moba-base-0)" />
			<circle cx={90} cy={10} r={24} fill="url(#moba-base-1)" />
			{/* River */}
			<path
				d="M3 3 L97 97"
				stroke="#24506e"
				strokeWidth={7}
				strokeLinecap="round"
				opacity={0.85}
			/>
			{/* Lanes */}
			{LANES.map((lane) => (
				<polyline
					key={lane}
					points={LANE_PATHS[lane].map((p) => p.join(",")).join(" ")}
					fill="none"
					stroke="#7d6a4f"
					strokeWidth={2.4}
					strokeLinejoin="round"
					opacity={0.75}
				/>
			))}
			{/* Roshan */}
			<circle
				cx={ROSHAN[0]}
				cy={ROSHAN[1]}
				r={2.6}
				fill="#3a2a55"
				stroke="#b07cff"
				strokeWidth={0.5}
			/>
			<text
				x={ROSHAN[0]}
				y={ROSHAN[1] + 1}
				fontSize={2.6}
				textAnchor="middle"
				fill="#d8c4ff"
			>
				R
			</text>

			{/* Buildings */}
			{([0, 1] as const).map((t) => (
				<g key={t}>
					{LANES.map((lane, laneIndex) => {
						const left = map[t]![laneIndex]!;
						return (
							<g key={lane}>
								{[1, 2, 3].map((tier) => (
									<Building
										key={tier}
										alive={tier > 3 - left}
										point={lanePoint(lane, TOWER_F[t][tier - 1]!)}
										size={2.4}
										t={t}
										shape="square"
									/>
								))}
								<Building
									alive={map[t]![3 + laneIndex] === 1}
									point={lanePoint(lane, RAX_F[t]!)}
									size={1.9}
									t={t}
									shape="rax"
								/>
							</g>
						);
					})}
					{[0, 1].map((i) => (
						<Building
							key={i}
							alive={map[t]![6]! > i}
							point={
								t === 0
									? i === 0
										? [14, 84]
										: [16, 88]
									: i === 0
										? [86, 16]
										: [84, 12]
							}
							size={1.9}
							t={t}
							shape="square"
						/>
					))}
					<Building
						alive={map[t]![7] === 1}
						point={BASES[t]}
						size={5}
						t={t}
						shape="ancient"
					/>
				</g>
			))}

			{flash ? (
				<circle
					key={`${minute}-${last?.kind}`}
					className="moba-flash"
					cx={flash[0]}
					cy={flash[1]}
					r={6}
					fill="none"
					stroke={EVENT_COLORS[last!.kind]}
					strokeWidth={1}
				/>
			) : null}

			{/* Heroes */}
			{teams.map((team, i) => {
				const t = i as 0 | 1;
				return team.players
					.filter((p: any) => moba.picked[p.pid] !== undefined)
					.map((p: any) => {
						const heroId = moba.picked[p.pid]!;
						const hero = HEROES[heroId];
						const role = p.role ?? p.pos;
						const [x, y] = heroPosition({ moba, pid: p.pid, role, t });
						const dead = (moba.deadUntil[p.pid] ?? -1) > minute;
						return (
							<g
								key={p.pid}
								className="moba-hero-token"
								style={{ transform: `translate(${x}px, ${y}px)` }}
								opacity={dead ? 0.35 : 1}
							>
								<title>
									{p.name} - {hero?.name}
									{dead ? " (dead)" : ""}
								</title>
								<circle
									r={2.7}
									fill={SIDE_COLORS[t]}
									stroke={team.tid === userTid ? "#ffd84d" : "#0b0f14"}
									strokeWidth={team.tid === userTid ? 0.7 : 0.45}
								/>
								<text
									y={0.9}
									fontSize={2.4}
									fontWeight={700}
									textAnchor="middle"
									fill="#0b0f14"
								>
									{hero ? initials(hero.name) : "?"}
								</text>
							</g>
						);
					});
			})}
		</svg>
	);
};

const GoldGraph = ({ moba }: { moba: MobaLiveState }) => {
	const points = moba.gold;
	const maxTime = Math.max(30, moba.minute, ...points.map((p) => p.time));
	const maxAbs = Math.max(5000, ...points.map((p) => Math.abs(p.lead)));
	const W = 200;
	const H = 50;
	const x = (time: number) => (time / maxTime) * W;
	const y = (lead: number) => H / 2 - (lead / maxAbs) * (H / 2 - 2);
	const line = points.map((p) => `${x(p.time)},${y(p.lead)}`).join(" ");
	const area = `0,${H / 2} ${line} ${x(points.at(-1)?.time ?? 0)},${H / 2}`;
	const lead = points.at(-1)?.lead ?? 0;

	return (
		<div className="moba-panel">
			<div className="moba-panel-title d-flex justify-content-between">
				<span>Gold lead</span>
				<span style={{ color: SIDE_COLORS[lead >= 0 ? 0 : 1] }}>
					{lead === 0 ? "even" : `+${(Math.abs(lead) / 1000).toFixed(1)}k`}
				</span>
			</div>
			<svg
				viewBox={`0 0 ${W} ${H}`}
				preserveAspectRatio="none"
				className="w-100"
				style={{ height: 70 }}
			>
				<defs>
					<clipPath id="moba-gold-top">
						<rect x={0} y={0} width={W} height={H / 2} />
					</clipPath>
					<clipPath id="moba-gold-bottom">
						<rect x={0} y={H / 2} width={W} height={H / 2} />
					</clipPath>
				</defs>
				<line
					x1={0}
					x2={W}
					y1={H / 2}
					y2={H / 2}
					stroke="rgba(255,255,255,0.25)"
					strokeWidth={0.5}
				/>
				<polygon
					points={area}
					fill={SIDE_COLORS[0]}
					opacity={0.35}
					clipPath="url(#moba-gold-top)"
				/>
				<polygon
					points={area}
					fill={SIDE_COLORS[1]}
					opacity={0.35}
					clipPath="url(#moba-gold-bottom)"
				/>
				<polyline
					points={line}
					fill="none"
					stroke="#e8eaed"
					strokeWidth={0.8}
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
		</div>
	);
};

const roleOrder = (p: any) => POSITIONS.indexOf(p.role ?? p.pos);

const TeamPanel = ({
	moba,
	t,
	team,
	userTid,
}: {
	moba: MobaLiveState;
	t: 0 | 1;
	team: any;
	userTid: number | undefined;
}) => {
	const players = (team.players as any[])
		.filter((p) => p.hero !== undefined || moba.picked[p.pid] !== undefined)
		.toSorted((a, b) => roleOrder(a) - roleOrder(b));
	const maxNw = Math.max(
		1,
		...(team.players as any[]).map((p: any) => p.nw ?? 0),
	);

	return (
		<div className="moba-panel moba-team-panel">
			<div
				className="moba-panel-title d-flex align-items-center"
				style={{ borderColor: SIDE_COLORS[t] }}
			>
				<span
					className="moba-side-dot me-2"
					style={{ backgroundColor: SIDE_COLORS[t] }}
				/>
				<a
					href={helpers.leagueUrl(["roster", `${team.abbrev}_${team.tid}`])}
					className={clsx("text-truncate", team.tid === userTid && "fw-bold")}
				>
					{team.region} {team.name}
				</a>
			</div>
			{players.map((p) => {
				const heroId = moba.picked[p.pid];
				const hero = heroId !== undefined ? HEROES[heroId] : undefined;
				const role = (p.role ?? p.pos) as Position;
				const deadUntil = moba.deadUntil[p.pid] ?? -1;
				const dead = moba.draftDone && deadUntil > moba.minute;
				return (
					<div
						key={p.pid}
						className={clsx("moba-player-row", dead && "moba-dead")}
					>
						<div className="moba-role" title={POSITION_NAMES[role]}>
							{role}
						</div>
						<div className="flex-grow-1 overflow-hidden">
							<div className="d-flex justify-content-between">
								<span className="moba-hero-name text-truncate">
									{hero ? hero.name : "Picking..."}
								</span>
								<span className="moba-kda">
									{p.k ?? 0}/{p.d ?? 0}/{p.a ?? 0}
								</span>
							</div>
							<div className="d-flex justify-content-between moba-sub">
								<a
									href={helpers.leagueUrl(["player", p.pid])}
									className="text-truncate"
								>
									{p.name}
								</a>
								<span>
									{dead ? (
										<span className="moba-respawn">
											☠ {deadUntil - moba.minute}m
										</span>
									) : (
										`${((p.nw ?? 0) / 1000).toFixed(1)}k`
									)}
								</span>
							</div>
							<div className="moba-nw-bar">
								<div
									style={{
										width: `${(100 * (p.nw ?? 0)) / maxNw}%`,
										backgroundColor: SIDE_COLORS[t],
									}}
								/>
							</div>
						</div>
					</div>
				);
			})}
			{!moba.draftDone && moba.bans[t].length > 0 ? (
				<div className="moba-bans">
					Bans: {moba.bans[t].map((heroId) => HEROES[heroId]?.name).join(", ")}
				</div>
			) : null}
		</div>
	);
};

const Scoreboard = ({
	boxScore,
	moba,
}: {
	boxScore: any;
	moba: MobaLiveState;
}) => {
	const teams = boxScore.teams as [any, any];
	const status = !moba.draftDone
		? "Draft"
		: boxScore.gameOver
			? "Final"
			: `${moba.minute}:00`;
	return (
		<div className="moba-scoreboard">
			{teams.map((t, i) => (
				<div
					key={i}
					className={clsx(
						"moba-score-team",
						i === 1 && "flex-row-reverse text-end",
					)}
				>
					<div
						className="moba-score-name"
						style={{ color: SIDE_COLORS[i as 0 | 1] }}
					>
						<div className="moba-score-abbrev">{t.abbrev}</div>
						<div className="moba-score-sub">
							Towers {t.tw ?? 0} · Rosh {t.rosh ?? 0}
						</div>
					</div>
					<div className="moba-score-kills">{t.k ?? 0}</div>
				</div>
			))}
			<div className="moba-score-clock">
				<div>{status}</div>
				{boxScore.gameOver ? (
					<div className="moba-score-sub">
						{teams.find((t) => t.pts > 0)?.abbrev} win
					</div>
				) : null}
			</div>
		</div>
	);
};

export const MobaMatchView = ({
	boxScore,
	userTid,
}: {
	boxScore: any;
	userTid: number | undefined;
}) => {
	const moba = boxScore.moba as MobaLiveState | undefined;
	if (!moba) {
		return null;
	}
	const teams = boxScore.teams as [any, any];

	return (
		<div className="moba-match mb-3">
			<Scoreboard boxScore={boxScore} moba={moba} />
			<div className="moba-match-grid">
				<TeamPanel moba={moba} t={0} team={teams[0]} userTid={userTid} />
				<div className="moba-map-wrapper">
					<MiniMap moba={moba} teams={teams} userTid={userTid} />
				</div>
				<TeamPanel moba={moba} t={1} team={teams[1]} userTid={userTid} />
			</div>
			<GoldGraph moba={moba} />
		</div>
	);
};
