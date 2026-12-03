import { useState } from "react";
import useTitleBar from "../hooks/useTitleBar.tsx";
import { helpers } from "../util/helpers.ts";
import { toWorker } from "../util/toWorker.ts";
import { confirm } from "../util/confirm.tsx";
import type { MoodTrait, View } from "../../common/types.ts";
import { ActionButton } from "../components/ActionButton.tsx";
import { PlayerPicture } from "../components/PlayerPicture.tsx";
import { SafeHtml } from "../components/SafeHtml.tsx";
import { SkillsBlock } from "../components/SkillsBlock.tsx";
import { PLAYER } from "../../common/constants.ts";

type CareerPos = "PG" | "SG" | "SF" | "PF" | "C";
type CareerTalent = "low" | "medium" | "high" | "top";

const POS_OPTIONS: [CareerPos, string][] = [
	["PG", "PG – point guard"],
	["SG", "SG – shooting guard"],
	["SF", "SF – small forward"],
	["PF", "PF – power forward"],
	["C", "C – center"],
];

const TALENT_OPTIONS: [CareerTalent, string][] = [
	["low", "Low (late pick / undrafted)"],
	["medium", "Medium (2nd round)"],
	["high", "High (1st round)"],
	["top", "Top prospect (lottery)"],
];

const RATING_LABELS: Record<string, string> = {
	hgt: "Hgt",
	stre: "Str",
	spd: "Spd",
	jmp: "Jmp",
	endu: "End",
	ins: "Ins",
	dnk: "Dnk",
	ft: "FT",
	fg: "2Pt",
	tp: "3Pt",
	oiq: "oIQ",
	diq: "dIQ",
	drb: "Drb",
	pss: "Pss",
	reb: "Reb",
};

const STAT_LABELS: Record<string, string> = {
	gp: "G",
	gs: "GS",
	min: "MP",
	pts: "PTS",
	trb: "TRB",
	ast: "AST",
	stl: "STL",
	blk: "BLK",
	fgp: "FG%",
	tpp: "3P%",
	ftp: "FT%",
	per: "PER",
	ewa: "EWA",
	ws: "WS",
	ws48: "WS/48",
};

const TRAIT_TEXT: Record<string, { text: string; className: string }> = {
	bust: {
		text: "Bust – never reached his potential",
		className: "text-danger",
	},
	normal: {
		text: "Normal – developed about as expected",
		className: "text-body",
	},
	talent: {
		text: "Talent – exceeded the scouts' expectations",
		className: "text-success",
	},
};

const CONTRACT_TYPES: Record<string, string> = {
	rookie: "Rookie contract",
	freeAgent: "Free agent",
	reSign: "Re-signing",
	unknown: "Other",
};

const formatStat = (stat: string, value: any) => {
	if (typeof value !== "number") {
		return "";
	}
	if (stat === "gp" || stat === "gs") {
		return String(value);
	}
	if (stat === "ws48") {
		return value.toFixed(3);
	}
	return value.toFixed(1);
};

const StartCareer = ({
	candidates,
	onDone,
}: {
	candidates: View<"career">["candidates"];
	onDone?: () => void;
}) => {
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [pos, setPos] = useState<CareerPos>("SF");
	const [talent, setTalent] = useState<CareerTalent>("high");
	const [creating, setCreating] = useState(false);
	const [followPid, setFollowPid] = useState<number | undefined>(
		candidates[0]?.pid,
	);

	return (
		<div className="row">
			<div className="col-lg-6 mb-4">
				<h2>Create a new player</h2>
				<p>
					The player will appear as a prospect in the next draft. His hidden
					type (bust, normal or talent) will only be revealed when his career is
					over.
				</p>
				<form
					onSubmit={async (event) => {
						event.preventDefault();
						setCreating(true);
						try {
							await toWorker("career", "createPlayer", {
								firstName,
								lastName,
								pos,
								talent,
							});
							onDone?.();
						} finally {
							setCreating(false);
						}
					}}
				>
					<div className="row">
						<div className="col-sm-6 mb-3">
							<label className="form-label" htmlFor="career-first">
								First name
							</label>
							<input
								id="career-first"
								className="form-control"
								placeholder="Random"
								value={firstName}
								onChange={(e) => setFirstName(e.target.value)}
							/>
						</div>
						<div className="col-sm-6 mb-3">
							<label className="form-label" htmlFor="career-last">
								Last name
							</label>
							<input
								id="career-last"
								className="form-control"
								placeholder="Random"
								value={lastName}
								onChange={(e) => setLastName(e.target.value)}
							/>
						</div>
					</div>
					<div className="mb-3">
						<label className="form-label" htmlFor="career-pos">
							Position
						</label>
						<select
							id="career-pos"
							className="form-select"
							value={pos}
							onChange={(e) => setPos(e.target.value as CareerPos)}
						>
							{POS_OPTIONS.map(([value, text]) => (
								<option key={value} value={value}>
									{text}
								</option>
							))}
						</select>
					</div>
					<div className="mb-3">
						<label className="form-label" htmlFor="career-talent">
							Talent level
						</label>
						<select
							id="career-talent"
							className="form-select"
							value={talent}
							onChange={(e) => setTalent(e.target.value as CareerTalent)}
						>
							{TALENT_OPTIONS.map(([value, text]) => (
								<option key={value} value={value}>
									{text}
								</option>
							))}
						</select>
					</div>
					<ActionButton
						type="submit"
						processing={creating}
						processingText="Creating"
					>
						Start career
					</ActionButton>
				</form>
			</div>
			<div className="col-lg-6 mb-4">
				<h2>Or follow an existing player</h2>
				<p>Draft prospects and young players (age 22 and under).</p>
				{candidates.length === 0 ? (
					<p>No players available.</p>
				) : (
					<form
						onSubmit={async (event) => {
							event.preventDefault();
							if (followPid !== undefined) {
								await toWorker("career", "followPlayer", followPid);
								onDone?.();
							}
						}}
					>
						<select
							className="form-select mb-3"
							size={12}
							value={followPid}
							onChange={(e) => setFollowPid(Number(e.target.value))}
						>
							{candidates.map((c) => (
								<option key={c.pid} value={c.pid}>
									{c.name}, {c.pos}, age {c.age}, {c.ovr}/{c.pot}{" "}
									{c.prospect ? `(${c.draftYear} draft)` : `(${c.abbrev})`}
								</option>
							))}
						</select>
						<button type="submit" className="btn btn-secondary">
							Follow career
						</button>
					</form>
				)}
			</div>
		</div>
	);
};

type FullView = Extract<View<"career">, { details: unknown }>;

const RELATIVE_TEXT: Record<string, string> = {
	father: "father",
	son: "son",
	brother: "brother",
};

const injuryProneText = (injuryProne: number) => {
	if (injuryProne < 0.8) {
		return "Injury proneness: iron man – got hurt less than others";
	}
	if (injuryProne > 1.3) {
		return "Injury proneness: high – his body often let him down";
	}
	return "Injury proneness: normal";
};

const FOCUS_OPTIONS: [string, string][] = [
	["balanced", "Balanced"],
	["shooting", "Shooting (2Pt, 3Pt, FT)"],
	["inside", "Inside (inside scoring, dunks, rebounding, strength)"],
	["playmaking", "Playmaking (dribbling, passing, offensive IQ)"],
	["defense", "Defense (defensive IQ, rebounding, jumping)"],
	["athleticism", "Athleticism (speed, jumping, endurance, strength)"],
];

const PRIORITY_OPTIONS: [MoodTrait, string][] = [
	["$", "Money"],
	["W", "Winning"],
	["F", "Fame and playing time"],
	["L", "Loyalty to team"],
];

const PAUSE_OPTIONS: [string, string][] = [
	["trade", "Trade"],
	["freeAgent", "Contract signing"],
	["reSigned", "Contract extension"],
	["release", "Released by team"],
	["award", "Award"],
	["careerFreeAgent", "Choosing a team in free agency"],
	["injured", "Injury"],
	["draft", "Draft"],
	["retired", "Retirement"],
];

const CareerPlayersBar = ({
	careerPlayers,
	onCreate,
	selectedPid,
	showCreate,
}: {
	careerPlayers: View<"career">["careerPlayers"];
	onCreate: () => void;
	selectedPid: number | undefined;
	showCreate: boolean;
}) => {
	if (careerPlayers.length === 0) {
		return null;
	}

	return (
		<div className="mb-3">
			<div className="d-flex flex-wrap gap-2 align-items-center">
				{careerPlayers.map((cp) => (
					<button
						key={cp.pid}
						className={`btn btn-sm ${
							cp.pid === selectedPid && !showCreate
								? "btn-primary"
								: cp.retired
									? "btn-outline-secondary"
									: "btn-outline-primary"
						}`}
						onClick={async () => {
							await toWorker("career", "selectPlayer", cp.pid);
							if (showCreate) {
								onCreate();
							}
						}}
						title={`Peak rating ${cp.peakOvr}`}
					>
						{cp.generation > 1 ? `${cp.generation}. ` : ""}
						{cp.name} · {cp.pos} · {cp.retired ? cp.peakOvr : cp.ovr} ·{" "}
						{cp.status}
						{cp.hof ? " · HoF" : ""}
					</button>
				))}
				<button
					className={`btn btn-sm ${showCreate ? "btn-success" : "btn-outline-success"}`}
					onClick={onCreate}
				>
					+ New player
				</button>
			</div>
		</div>
	);
};

const SimControls = ({
	gameOver,
	onlyAll,
	pauseTypes,
}: {
	gameOver: boolean;
	onlyAll?: boolean;
	pauseTypes: string[];
}) => {
	const [simming, setSimming] = useState(false);
	const [numSeasons, setNumSeasons] = useState("3");
	const [showPause, setShowPause] = useState(false);

	const sim = async (type: string, extra?: { numSeasons: number }) => {
		setSimming(true);
		try {
			await toWorker("career", "sim", { type: type as any, ...extra });
		} finally {
			setSimming(false);
		}
	};

	const buttonClass = "btn btn-sm btn-outline-primary";

	if (onlyAll) {
		return (
			<button
				className="btn btn-secondary"
				disabled={gameOver || simming}
				onClick={() => sim("allCareers")}
			>
				Sim until all your players have retired
			</button>
		);
	}

	return (
		<div className="card mb-3">
			<div className="card-body py-2">
				<div className="fw-bold mb-2">Simulation</div>
				<div className="d-flex flex-wrap gap-2 mb-2">
					<button
						className={buttonClass}
						disabled={gameOver || simming}
						onClick={() => sim("week")}
					>
						Week
					</button>
					<button
						className={buttonClass}
						disabled={gameOver || simming}
						onClick={() => sim("untilPlayoffs")}
					>
						Until playoffs
					</button>
					<button
						className={buttonClass}
						disabled={gameOver || simming}
						onClick={() => sim("untilDraft")}
					>
						Until draft
					</button>
					<button
						className={buttonClass}
						disabled={gameOver || simming}
						onClick={() => sim("untilFreeAgency")}
					>
						Until free agency
					</button>
					<ActionButton
						onClick={() => sim("season")}
						processing={simming}
						disabled={gameOver}
					>
						Season
					</ActionButton>
					<div className="input-group input-group-sm" style={{ width: 170 }}>
						<input
							type="number"
							className="form-control"
							min={1}
							max={50}
							value={numSeasons}
							onChange={(e) => setNumSeasons(e.target.value)}
						/>
						<button
							className="btn btn-outline-primary"
							disabled={gameOver || simming}
							onClick={() =>
								sim("seasons", { numSeasons: Number(numSeasons) || 1 })
							}
						>
							seasons
						</button>
					</div>
					<button
						className="btn btn-sm btn-secondary"
						disabled={gameOver || simming}
						onClick={() => sim("career")}
					>
						Whole career
					</button>
					<button
						className="btn btn-sm btn-secondary"
						disabled={gameOver || simming}
						onClick={() => sim("allCareers")}
					>
						All careers
					</button>
				</div>
				<button
					className="btn btn-link btn-sm p-0"
					onClick={() => setShowPause((value) => !value)}
				>
					Auto pause:{" "}
					{pauseTypes.length > 0 ? `${pauseTypes.length} events` : "off"}{" "}
					{showPause ? "▲" : "▼"}
				</button>
				{showPause ? (
					<div className="mt-2">
						<div className="text-body-secondary mb-1">
							The sim will stop when any of your players has a:
						</div>
						<div className="d-flex flex-wrap gap-3">
							{PAUSE_OPTIONS.map(([type, text]) => (
								<div className="form-check" key={type}>
									<input
										className="form-check-input"
										type="checkbox"
										id={`career-pause-${type}`}
										checked={pauseTypes.includes(type)}
										onChange={async () => {
											const newTypes = pauseTypes.includes(type)
												? pauseTypes.filter((t) => t !== type)
												: [...pauseTypes, type];
											await toWorker("career", "setPauseTypes", newTypes);
										}}
									/>
									<label
										className="form-check-label"
										htmlFor={`career-pause-${type}`}
									>
										{text}
									</label>
								</div>
							))}
						</div>
					</div>
				) : null}
			</div>
		</div>
	);
};

const STRATEGY_TEXT: Record<string, string> = {
	contending: "Contending",
	rebuilding: "Rebuilding",
};

const FreeAgencyPanel = ({
	freeAgency,
	pid,
	chooseTeam,
}: {
	freeAgency: NonNullable<FullView["freeAgency"]>;
	pid: number;
	chooseTeam: boolean;
}) => {
	const [signing, setSigning] = useState<number | undefined>();

	return (
		<div className="card mb-4 border-success">
			<div className="card-body py-2">
				<div className="fw-bold mb-2">Free agency – team offers</div>
				{!freeAgency.open ? (
					<p className="mb-0">
						The free agent market opens when free agency starts.
						{chooseTeam
							? " Offers will show up here, and you pick the team."
							: ""}
					</p>
				) : freeAgency.offers.length === 0 ? (
					<p className="mb-0">
						No team is interested yet. Wait a few days – the player's demands
						drop over time, and roster spots open up.
					</p>
				) : (
					<>
						<p className="mb-2 text-body-secondary">
							{chooseTeam
								? "The AI won't sign him without you until the regular season starts. Pick a team:"
								: "You can pick the team yourself, or the AI will decide for you."}
						</p>
						<div className="table-responsive">
							<table className="table table-sm table-striped mb-0">
								<thead>
									<tr>
										<th>Team</th>
										<th>Record</th>
										<th>Status</th>
										<th>Role</th>
										<th>Offer</th>
										<th>Asking</th>
										<th>Interest</th>
										<th />
									</tr>
								</thead>
								<tbody>
									{freeAgency.offers.map((offer) => (
										<tr key={offer.tid}>
											<td>
												<a href={helpers.leagueUrl(["roster", offer.abbrev])}>
													{offer.region} {offer.name}
												</a>
												{offer.current ? (
													<span className="badge bg-secondary ms-1">
														former
													</span>
												) : null}
											</td>
											<td>
												{offer.won}-{offer.lost}
											</td>
											<td>{STRATEGY_TEXT[offer.strategy] ?? offer.strategy}</td>
											<td>{offer.role}</td>
											<td>
												<b>
													{helpers.formatCurrency(offer.amount / 1000, "M")}
												</b>
												/yr thru {offer.exp}
											</td>
											<td>
												{helpers.formatCurrency(offer.asking / 1000, "M")}
											</td>
											<td>
												{offer.willing ? (
													<span className="text-success">Wants to go</span>
												) : (
													<span className="text-danger">Not thrilled</span>
												)}
											</td>
											<td>
												<button
													className="btn btn-sm btn-success"
													disabled={signing !== undefined}
													onClick={async () => {
														setSigning(offer.tid);
														try {
															await toWorker("career", "signWithTeam", {
																pid,
																tid: offer.tid,
															});
														} finally {
															setSigning(undefined);
														}
													}}
												>
													{signing === offer.tid ? "..." : "Sign"}
												</button>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</>
				)}
			</div>
		</div>
	);
};

const ManagementPanel = ({
	canRequestTrade,
	pid,
	settings,
	tid,
}: {
	canRequestTrade: boolean;
	pid: number;
	settings: FullView["settings"];
	tid: number;
}) => {
	const [trading, setTrading] = useState(false);

	return (
		<div className="card mb-4">
			<div className="card-body py-2">
				<div className="fw-bold mb-2">Player decisions</div>
				<div className="row g-3">
					<div className="col-md-6">
						<label className="form-label mb-1" htmlFor="career-focus">
							Off-season training focus
						</label>
						<select
							id="career-focus"
							className="form-select form-select-sm"
							value={settings.focus}
							onChange={async (e) => {
								await toWorker("career", "setFocus", {
									pid,
									focus: e.target.value as any,
								});
							}}
						>
							{FOCUS_OPTIONS.map(([value, text]) => (
								<option key={value} value={value}>
									{text}
								</option>
							))}
						</select>
						<div className="form-text">
							Chosen skills grow faster, others a bit slower.
						</div>
					</div>
					<div className="col-md-6">
						<div className="mb-1">Contract priorities (up to 2)</div>
						<div className="d-flex flex-wrap gap-3">
							{PRIORITY_OPTIONS.map(([trait, text]) => {
								const checked = settings.moodTraits.includes(trait);
								return (
									<div className="form-check" key={trait}>
										<input
											className="form-check-input"
											type="checkbox"
											id={`career-trait-${trait}`}
											checked={checked}
											disabled={!checked && settings.moodTraits.length >= 2}
											onChange={async () => {
												const traits = checked
													? settings.moodTraits.filter((t) => t !== trait)
													: [...settings.moodTraits, trait];
												await toWorker("career", "setPriorities", {
													pid,
													traits,
												});
											}}
										/>
										<label
											className="form-check-label"
											htmlFor={`career-trait-${trait}`}
										>
											{text}
										</label>
									</div>
								);
							})}
						</div>
						<div className="form-text">
							Affects which team the player signs with.
						</div>
					</div>
				</div>
				<div className="d-flex flex-wrap gap-3 align-items-center mt-3">
					<div className="form-check">
						<input
							className="form-check-input"
							type="checkbox"
							id="career-choose-team"
							checked={settings.chooseTeam}
							onChange={async () => {
								await toWorker("career", "setChooseTeam", {
									pid,
									chooseTeam: !settings.chooseTeam,
								});
							}}
						/>
						<label className="form-check-label" htmlFor="career-choose-team">
							I choose the team in free agency
						</label>
					</div>
					<div className="form-check">
						<input
							className="form-check-input"
							type="checkbox"
							id="career-no-retire"
							checked={settings.noRetire}
							onChange={async () => {
								await toWorker("career", "setNoRetire", {
									pid,
									noRetire: !settings.noRetire,
								});
							}}
						/>
						<label className="form-check-label" htmlFor="career-no-retire">
							Play as long as possible (don't retire while still good enough)
						</label>
					</div>
					{tid >= 0 ? (
						<ActionButton
							variant="secondary"
							processing={trading}
							disabled={!canRequestTrade}
							onClick={async () => {
								setTrading(true);
								try {
									await toWorker("career", "requestTrade", pid);
								} finally {
									setTrading(false);
								}
							}}
						>
							Request trade
						</ActionButton>
					) : null}
					{tid !== PLAYER.UNDRAFTED ? (
						<button
							className="btn btn-sm btn-outline-danger"
							onClick={async () => {
								const proceed = await confirm(
									"End this player's career right now?",
									{ okText: "Retire" },
								);
								if (proceed) {
									await toWorker("career", "retireNow", pid);
								}
							}}
						>
							Retire
						</button>
					) : null}
					<button
						className="btn btn-sm btn-outline-secondary"
						onClick={async () => {
							const proceed = await confirm(
								"Remove this player from your careers? The player stays in the league.",
								{ okText: "Remove" },
							);
							if (proceed) {
								await toWorker("career", "removePlayer", pid);
							}
						}}
					>
						Remove from list
					</button>
				</div>
			</div>
		</div>
	);
};

const DynastyForm = ({ parentPid }: { parentPid: number }) => {
	const [firstName, setFirstName] = useState("");
	const [creating, setCreating] = useState(false);

	return (
		<form
			className="d-flex flex-wrap gap-2 align-items-center"
			onSubmit={async (event) => {
				event.preventDefault();
				setCreating(true);
				try {
					await toWorker("career", "createDescendant", {
						parentPid,
						firstName,
					});
				} finally {
					setCreating(false);
				}
			}}
		>
			<input
				className="form-control form-control-sm"
				style={{ width: 220 }}
				placeholder="Son's first name (optional)"
				value={firstName}
				onChange={(e) => setFirstName(e.target.value)}
			/>
			<ActionButton
				type="submit"
				processing={creating}
				processingText="Creating"
			>
				Continue the dynasty – son
			</ActionButton>
			<span className="text-body-secondary">
				The son inherits some of his father's physical traits, skills and
				personality.
			</span>
		</form>
	);
};

const Career = (props: View<"career">) => {
	useTitleBar({ title: "Career" });
	const [showCreate, setShowCreate] = useState(false);

	if (!props.basketball) {
		return <p>Career mode is only available in basketball.</p>;
	}

	const { p } = props;

	const playersBar = (
		<CareerPlayersBar
			careerPlayers={props.careerPlayers}
			selectedPid={p?.pid}
			showCreate={showCreate || !p}
			onCreate={() => setShowCreate((value) => !value)}
		/>
	);

	if (!p || showCreate) {
		return (
			<>
				{playersBar}
				<StartCareer
					candidates={props.candidates}
					onDone={() => setShowCreate(false)}
				/>
			</>
		);
	}

	const {
		awardCounts,
		canRequestTrade,
		details,
		contracts,
		devTrait,
		events,
		family,
		injuryProne,
		peakOvr,
		ratingKeys,
		retired,
		settings,
		stats,
		teamName,
		teamsPlayedFor,
	} = props as FullView;

	const latestRatings = p.ratings.at(-1);

	let status;
	if (retired) {
		status =
			p.diedYear !== null
				? `Died in ${p.diedYear}`
				: `Retired in ${p.retiredYear}`;
	} else if (p.tid === PLAYER.UNDRAFTED) {
		status = `${p.draft.year} draft prospect`;
	} else if (p.tid === PLAYER.FREE_AGENT) {
		status = "Free agent";
	} else {
		status = teamName;
	}

	const seasonsPlayed = new Set(
		p.stats.filter((row: any) => row.gp > 0).map((row: any) => row.season),
	).size;

	return (
		<>
			{playersBar}
			<div className="d-flex flex-wrap gap-3 mb-3">
				<div style={{ width: 120, height: 180 }}>
					<PlayerPicture face={p.face} imgURL={p.imgURL} />
				</div>
				<div>
					<h1 className="mb-1">
						<a href={helpers.leagueUrl(["player", p.pid])}>
							{p.firstName} {p.lastName}
						</a>
					</h1>
					<div className="mb-1">
						<b>{status}</b>
						{latestRatings ? ` · ${latestRatings.pos}` : null}
						{!retired ? ` · age ${p.age}` : null}
					</div>
					{latestRatings && !retired ? (
						<div className="mb-1">
							Overall: <b>{latestRatings.ovr}</b> · Potential:{" "}
							<b>
								{p.tid === PLAYER.UNDRAFTED
									? `~${latestRatings.pot}`
									: latestRatings.pot}
							</b>
							{p.tid === PLAYER.UNDRAFTED ? (
								<span className="text-body-secondary">
									{" "}
									(scouting estimate, the exact potential is revealed at the
									draft)
								</span>
							) : null}
						</div>
					) : null}
					{p.draft.round > 0 ? (
						<div className="mb-1">
							{p.draft.year} draft: round {p.draft.round}, pick {p.draft.pick}
						</div>
					) : p.tid !== PLAYER.UNDRAFTED ? (
						<div className="mb-1">Undrafted</div>
					) : null}
					{p.contract && p.tid >= 0 ? (
						<div className="mb-1">
							Contract: {helpers.formatCurrency(p.contract.amount, "M")}
							/yr thru {p.contract.exp}
						</div>
					) : null}
					{p.injury && p.injury.gamesRemaining > 0 ? (
						<div className="mb-1 text-danger">
							Injury: {p.injury.type} ({p.injury.gamesRemaining} more games)
						</div>
					) : null}
					{latestRatings ? <SkillsBlock skills={latestRatings.skills} /> : null}
				</div>
			</div>

			{!retired ? (
				<>
					{p.tid === PLAYER.FREE_AGENT && props.freeAgency ? (
						<FreeAgencyPanel
							freeAgency={props.freeAgency}
							pid={p.pid}
							chooseTeam={settings.chooseTeam}
						/>
					) : null}
					<SimControls
						gameOver={props.gameOver}
						pauseTypes={props.pauseTypes}
					/>
					<ManagementPanel
						pid={p.pid}
						tid={p.tid}
						canRequestTrade={canRequestTrade}
						settings={settings}
					/>
				</>
			) : (
				<div className="alert alert-secondary mb-4">
					<h2 className="mb-2">Career over</h2>
					{devTrait ? (
						<p className={`mb-2 fw-bold ${TRAIT_TEXT[devTrait]?.className}`}>
							{TRAIT_TEXT[devTrait]?.text}
						</p>
					) : null}
					{injuryProne !== undefined ? (
						<p className="mb-2">{injuryProneText(injuryProne)}</p>
					) : null}
					<p className="mb-2">
						Seasons: {seasonsPlayed} · Peak rating: {peakOvr}
						{p.hof ? " · Hall of Fame" : ""}
						{settings.generation > 1
							? ` · dynasty generation ${settings.generation}`
							: ""}
					</p>
					<DynastyForm parentPid={p.pid} />
					{props.careerPlayers.some((cp) => !cp.retired) ? (
						<div className="mt-2">
							<SimControls
								gameOver={props.gameOver}
								pauseTypes={props.pauseTypes}
								onlyAll
							/>
						</div>
					) : null}
				</div>
			)}

			{family.length > 0 ? (
				<div className="mb-3">
					<b>Family:</b>{" "}
					{family.map((relative, i) => (
						<span key={`${relative.type}-${relative.pid}`}>
							{i > 0 ? ", " : ""}
							{RELATIVE_TEXT[relative.type] ?? relative.type}{" "}
							<a href={helpers.leagueUrl(["player", relative.pid])}>
								{relative.name}
							</a>
						</span>
					))}
				</div>
			) : null}

			<div className="row">
				<div className="col-md-6 mb-3">
					<h2>Summary</h2>
					<ul className="list-unstyled">
						<li>Seasons in the league: {seasonsPlayed}</li>
						<li>Peak rating: {peakOvr}</li>
						{details.championships > 0 ? (
							<li>
								Championships: <b>{details.championships}</b>
							</li>
						) : null}
						{details.allStars > 0 ? (
							<li>All-Star games: {details.allStars}</li>
						) : null}
						<li>
							Totals: {details.careerTotals.pts.toLocaleString("en-US")} pts,{" "}
							{details.careerTotals.trb.toLocaleString("en-US")} reb,{" "}
							{details.careerTotals.ast.toLocaleString("en-US")} ast
						</li>
						{p.careerStats && (p.careerStats.gp ?? 0) > 0 ? (
							<li>
								Career: {p.careerStats.gp} games,{" "}
								{formatStat("pts", p.careerStats.pts)} pts,{" "}
								{formatStat("trb", p.careerStats.trb)} reb,{" "}
								{formatStat("ast", p.careerStats.ast)} ast per game
							</li>
						) : null}
						{teamsPlayedFor.length > 0 ? (
							<li>
								Teams:{" "}
								{teamsPlayedFor.map((t, i) => (
									<span key={t.tid}>
										{i > 0 ? ", " : ""}
										<a href={helpers.leagueUrl(["roster", t.abbrev])}>
											{t.name}
										</a>
									</span>
								))}
							</li>
						) : null}
					</ul>
				</div>
				<div className="col-md-6 mb-3">
					<h2>Awards</h2>
					{Object.keys(awardCounts).length === 0 ? (
						<p>None yet.</p>
					) : (
						<ul className="list-unstyled">
							{Object.entries(awardCounts).map(([type, count]) => (
								<li key={type}>
									{count > 1 ? `${count}× ` : ""}
									{type}
								</li>
							))}
						</ul>
					)}
				</div>
			</div>

			{details.moodTraits.length > 0 || details.careerHighs.length > 0 ? (
				<div className="row">
					{details.moodTraits.length > 0 ? (
						<div className="col-md-6 mb-3">
							<h2>Personality</h2>
							<ul className="list-unstyled">
								{details.moodTraits.map((trait) => (
									<li key={trait}>{trait}</li>
								))}
							</ul>
						</div>
					) : null}
					{details.careerHighs.length > 0 ? (
						<div className="col-md-6 mb-3">
							<h2>Single game highs</h2>
							<ul className="list-unstyled">
								{details.careerHighs.map((high) => (
									<li key={high.label}>
										{high.label}: <b>{high.value}</b>{" "}
										<span className="text-body-secondary">
											({high.season}
											{high.playoffs ? ", playoffs" : ""})
										</span>
									</li>
								))}
							</ul>
						</div>
					) : null}
				</div>
			) : null}

			{details.seasonSummaries.length > 0 ? (
				<>
					<h2>Season by season</h2>
					<div className="mb-4">
						{details.seasonSummaries
							.slice()
							.reverse()
							.map((s) => (
								<div
									key={s.season}
									className={`card mb-2 ${s.champion ? "border-warning" : ""}`}
								>
									<div className="card-body py-2">
										<div className="d-flex flex-wrap justify-content-between gap-2">
											<div>
												<b>
													{s.season} · age {s.age} · {s.team}
												</b>
												{s.numTeams > 1 ? (
													<span className="text-body-secondary">
														{" "}
														(+{s.numTeams - 1} other team)
													</span>
												) : null}
											</div>
											<div className="text-body-secondary">{s.role}</div>
										</div>
										<div className="fw-bold mb-1">{s.headline}</div>
										{s.gp === 0 ? (
											<div className="text-body-secondary">
												Did not play a game
												{s.ovr !== undefined ? ` · OVR ${s.ovr}` : ""}
											</div>
										) : null}
										<div className={s.gp === 0 ? "d-none" : undefined}>
											{s.gp} games ({s.gs} starts), {s.mpg.toFixed(1)} min ·{" "}
											{s.ppg.toFixed(1)} pts, {s.rpg.toFixed(1)} reb,{" "}
											{s.apg.toFixed(1)} ast
											{s.ovr !== undefined ? (
												<>
													{" "}
													· OVR {s.ovr}
													{s.ovrChange !== undefined && s.ovrChange !== 0 ? (
														<span
															className={
																s.ovrChange > 0
																	? "text-success ms-1"
																	: "text-danger ms-1"
															}
														>
															({s.ovrChange > 0 ? "+" : ""}
															{s.ovrChange})
														</span>
													) : null}
												</>
											) : null}
										</div>
										<div className={s.noTeam ? "d-none" : undefined}>
											Team: {s.won !== undefined ? `${s.won}-${s.lost}` : "?"}
											{s.playoffText ? ` · ${s.playoffText}` : ""}
											{s.playoffGp > 0
												? ` · playoffs: ${s.playoffGp} games, ${s.playoffPpg.toFixed(1)} pts`
												: ""}
										</div>
										{s.awards.length > 0 ? (
											<div className="text-success">
												Awards: {s.awards.join(", ")}
											</div>
										) : null}
										{s.notes.map((note, i) => (
											<div
												key={i}
												className={
													note.good ? "text-success" : "text-warning-emphasis"
												}
											>
												{note.good ? "▲ " : "▼ "}
												{note.text}
											</div>
										))}
										{s.milestones.length > 0 ? (
											<div className="text-primary">
												Milestones: {s.milestones.join(", ")}
											</div>
										) : null}
										{s.injuries.length > 0 ? (
											<div className="text-danger">
												Injuries ({s.gamesInjured} games missed):{" "}
												{s.injuries
													.map((injury) => `${injury.type} (${injury.games})`)
													.join(", ")}
											</div>
										) : null}
									</div>
								</div>
							))}
					</div>
				</>
			) : null}

			<h2>Ratings progression</h2>
			<div className="table-responsive mb-4">
				<table className="table table-sm table-striped table-hover text-center">
					<thead>
						<tr>
							<th>Season</th>
							<th>Age</th>
							<th>Pos</th>
							<th>OVR</th>
							<th>POT</th>
							{ratingKeys.map((key) => (
								<th key={key}>{RATING_LABELS[key] ?? key}</th>
							))}
						</tr>
					</thead>
					<tbody>
						{p.ratings.map((r: any, i: number) => {
							const prev = i > 0 ? p.ratings[i - 1] : undefined;
							const diff = prev ? r.ovr - prev.ovr : 0;
							return (
								<tr key={i}>
									<td>{r.season}</td>
									<td>{r.age}</td>
									<td>{r.pos}</td>
									<td>
										<b>{r.ovr}</b>
										{diff !== 0 ? (
											<span
												className={
													diff > 0 ? "text-success ms-1" : "text-danger ms-1"
												}
											>
												{diff > 0 ? `+${diff}` : diff}
											</span>
										) : null}
									</td>
									<td>{r.pot}</td>
									{ratingKeys.map((key) => (
										<td key={key}>{r[key]}</td>
									))}
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>

			<StatsTable
				title="Stats (regular season)"
				rows={p.stats}
				career={p.careerStats}
				stats={stats}
			/>
			<StatsTable
				title="Stats (playoffs)"
				rows={p.statsPlayoffs}
				career={p.careerStatsPlayoffs}
				stats={stats}
			/>

			{contracts.length > 0 ? (
				<>
					<h2>Contracts</h2>
					<div className="table-responsive mb-4">
						<table className="table table-sm table-striped">
							<thead>
								<tr>
									<th>Seasons</th>
									<th>Type</th>
									<th>Per year</th>
									<th>Total</th>
								</tr>
							</thead>
							<tbody>
								{contracts.map((c, i) => (
									<tr key={i}>
										<td>
											{c.start}–{c.exp}
										</td>
										<td>{CONTRACT_TYPES[c.type] ?? c.type}</td>
										<td>{helpers.formatCurrency(c.avg / 1000, "M")}</td>
										<td>{helpers.formatCurrency(c.total / 1000, "M")}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			) : null}

			{p.injuries.length > 0 ? (
				<>
					<h2>Injuries</h2>
					<ul className="mb-4">
						{p.injuries.map((injury: any, i: number) => (
							<li key={i}>
								{injury.season}: {injury.type} ({injury.games} games)
							</li>
						))}
					</ul>
				</>
			) : null}

			<h2>Career timeline</h2>
			{events.length === 0 ? (
				<p>Nothing has happened yet.</p>
			) : (
				<ul className="list-group mb-4">
					{events
						.slice()
						.reverse()
						.map((event, i) => (
							<li key={event.eid ?? i} className="list-group-item">
								<span className="badge bg-secondary me-2">{event.season}</span>
								<SafeHtml dirty={event.text} />
							</li>
						))}
				</ul>
			)}
		</>
	);
};

const StatsTable = ({
	career,
	rows,
	stats,
	title,
}: {
	career: any;
	rows: any[];
	stats: readonly string[];
	title: string;
}) => {
	const filtered = rows.filter((row) => row.gp > 0);
	if (filtered.length === 0) {
		return null;
	}

	return (
		<>
			<h2>{title}</h2>
			<div className="table-responsive mb-4">
				<table className="table table-sm table-striped table-hover text-center">
					<thead>
						<tr>
							<th>Season</th>
							<th>Team</th>
							<th>Age</th>
							{stats.map((stat) => (
								<th key={stat}>{STAT_LABELS[stat] ?? stat}</th>
							))}
						</tr>
					</thead>
					<tbody>
						{filtered.map((row, i) => (
							<tr key={i}>
								<td>{row.season}</td>
								<td>{row.abbrev}</td>
								<td>{row.age}</td>
								{stats.map((stat) => (
									<td key={stat}>{formatStat(stat, row[stat])}</td>
								))}
							</tr>
						))}
					</tbody>
					{career && career.gp > 0 ? (
						<tfoot>
							<tr className="fw-bold">
								<td>Career</td>
								<td />
								<td />
								{stats.map((stat) => (
									<td key={stat}>{formatStat(stat, career[stat])}</td>
								))}
							</tr>
						</tfoot>
					) : null}
				</table>
			</div>
		</>
	);
};

export default Career;
