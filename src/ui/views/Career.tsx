import { useState } from "react";
import useTitleBar from "../hooks/useTitleBar.tsx";
import { helpers } from "../util/helpers.ts";
import { toWorker } from "../util/toWorker.ts";
import { confirm } from "../util/confirm.tsx";
import type { View } from "../../common/types.ts";
import { ActionButton } from "../components/ActionButton.tsx";
import { PlayerPicture } from "../components/PlayerPicture.tsx";
import { SafeHtml } from "../components/SafeHtml.tsx";
import { SkillsBlock } from "../components/SkillsBlock.tsx";
import { PLAYER } from "../../common/constants.ts";

type CareerPos = "PG" | "SG" | "SF" | "PF" | "C";
type CareerTalent = "low" | "medium" | "high" | "top";

const POS_OPTIONS: [CareerPos, string][] = [
	["PG", "PG – розігруючий захисник"],
	["SG", "SG – атакуючий захисник"],
	["SF", "SF – легкий форвард"],
	["PF", "PF – важкий форвард"],
	["C", "C – центровий"],
];

const TALENT_OPTIONS: [CareerTalent, string][] = [
	["low", "Низький (пізній вибір / недрафтований)"],
	["medium", "Середній (2-й раунд)"],
	["high", "Високий (1-й раунд)"],
	["top", "Топ-проспект (лотерея)"],
];

const RATING_LABELS: Record<string, string> = {
	hgt: "Зр",
	stre: "Сил",
	spd: "Шв",
	jmp: "Стр",
	endu: "Вит",
	ins: "Під",
	dnk: "Дан",
	ft: "ШК",
	fg: "2О",
	tp: "3О",
	oiq: "IQ-А",
	diq: "IQ-З",
	drb: "Дриб",
	pss: "Пас",
	reb: "Підб",
};

const STAT_LABELS: Record<string, string> = {
	gp: "І",
	gs: "ІС",
	min: "Хв",
	pts: "Оч",
	trb: "Підб",
	ast: "Пер",
	stl: "Пх",
	blk: "Бл",
	fgp: "КД%",
	tpp: "3О%",
	ftp: "ШК%",
	per: "PER",
	ewa: "EWA",
	ws: "WS",
	ws48: "WS/48",
};

const TRAIT_TEXT: Record<string, { text: string; className: string }> = {
	bust: {
		text: "Баст – не реалізував свій потенціал",
		className: "text-danger",
	},
	normal: {
		text: "Звичайний – розвивався приблизно як очікувалось",
		className: "text-body",
	},
	talent: {
		text: "Талант – перевершив очікування скаутів",
		className: "text-success",
	},
};

const CONTRACT_TYPES: Record<string, string> = {
	rookie: "Контракт новачка",
	freeAgent: "Вільний агент",
	reSign: "Продовження",
	unknown: "Інше",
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
}: {
	candidates: View<"career">["candidates"];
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
				<h2>Створити нового гравця</h2>
				<p>
					Гравець з'явиться як проспект найближчого драфту. Його прихований тип
					(баст, звичайний чи талант) стане відомим лише після завершення
					кар'єри.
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
						} finally {
							setCreating(false);
						}
					}}
				>
					<div className="row">
						<div className="col-sm-6 mb-3">
							<label className="form-label" htmlFor="career-first">
								Ім'я
							</label>
							<input
								id="career-first"
								className="form-control"
								placeholder="Випадкове"
								value={firstName}
								onChange={(e) => setFirstName(e.target.value)}
							/>
						</div>
						<div className="col-sm-6 mb-3">
							<label className="form-label" htmlFor="career-last">
								Прізвище
							</label>
							<input
								id="career-last"
								className="form-control"
								placeholder="Випадкове"
								value={lastName}
								onChange={(e) => setLastName(e.target.value)}
							/>
						</div>
					</div>
					<div className="mb-3">
						<label className="form-label" htmlFor="career-pos">
							Позиція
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
							Рівень таланту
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
						processingText="Створення"
					>
						Почати кар'єру
					</ActionButton>
				</form>
			</div>
			<div className="col-lg-6 mb-4">
				<h2>Або стежити за наявним гравцем</h2>
				<p>Проспекти драфту та молоді гравці (до 22 років).</p>
				{candidates.length === 0 ? (
					<p>Немає доступних гравців.</p>
				) : (
					<form
						onSubmit={async (event) => {
							event.preventDefault();
							if (followPid !== undefined) {
								await toWorker("career", "followPlayer", followPid);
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
									{c.name}, {c.pos}, {c.age} р., {c.ovr}/{c.pot}{" "}
									{c.prospect ? `(драфт ${c.draftYear})` : `(${c.abbrev})`}
								</option>
							))}
						</select>
						<button type="submit" className="btn btn-secondary">
							Стежити за кар'єрою
						</button>
					</form>
				)}
			</div>
		</div>
	);
};

const Career = (props: View<"career">) => {
	useTitleBar({ title: "Кар'єра" });
	const [simming, setSimming] = useState(false);

	if (!props.basketball) {
		return <p>Режим кар'єри доступний лише в баскетболі.</p>;
	}

	const { p } = props;
	if (!p) {
		return <StartCareer candidates={props.candidates} />;
	}

	const {
		awardCounts,
		details,
		contracts,
		devTrait,
		events,
		peakOvr,
		ratingKeys,
		retired,
		stats,
		teamName,
		teamsPlayedFor,
	} = props as Required<View<"career">>;

	const latestRatings = p.ratings.at(-1);

	let status;
	if (retired) {
		status =
			p.diedYear !== null
				? `Помер у ${p.diedYear}`
				: `На пенсії з ${p.retiredYear}`;
	} else if (p.tid === PLAYER.UNDRAFTED) {
		status = `Проспект драфту ${p.draft.year}`;
	} else if (p.tid === PLAYER.FREE_AGENT) {
		status = "Вільний агент";
	} else {
		status = teamName;
	}

	const sim = async (type: "season" | "career") => {
		setSimming(true);
		try {
			await toWorker("career", "sim", { type });
		} finally {
			setSimming(false);
		}
	};

	const seasonsPlayed = new Set(
		p.stats.filter((row: any) => row.gp > 0).map((row: any) => row.season),
	).size;

	return (
		<>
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
						{!retired ? ` · ${p.age} р.` : null}
					</div>
					{latestRatings && !retired ? (
						<div className="mb-1">
							Загальний рейтинг: <b>{latestRatings.ovr}</b> · Потенціал:{" "}
							<b>
								{p.tid === PLAYER.UNDRAFTED
									? `~${latestRatings.pot}`
									: latestRatings.pot}
							</b>
							{p.tid === PLAYER.UNDRAFTED ? (
								<span className="text-body-secondary">
									{" "}
									(оцінка скаутів, точний потенціал стане відомим на драфті)
								</span>
							) : null}
						</div>
					) : null}
					{p.draft.round > 0 ? (
						<div className="mb-1">
							Драфт {p.draft.year}: раунд {p.draft.round}, пік {p.draft.pick}
						</div>
					) : p.tid !== PLAYER.UNDRAFTED ? (
						<div className="mb-1">Недрафтований</div>
					) : null}
					{p.contract && p.tid >= 0 ? (
						<div className="mb-1">
							Контракт: {helpers.formatCurrency(p.contract.amount, "M")}
							/рік до {p.contract.exp}
						</div>
					) : null}
					{p.injury && p.injury.gamesRemaining > 0 ? (
						<div className="mb-1 text-danger">
							Травма: {p.injury.type} (ще {p.injury.gamesRemaining} ігор)
						</div>
					) : null}
					{latestRatings ? <SkillsBlock skills={latestRatings.skills} /> : null}
				</div>
			</div>

			{!retired ? (
				<div className="d-flex flex-wrap gap-2 mb-4">
					<ActionButton
						onClick={() => sim("season")}
						processing={simming}
						disabled={props.gameOver}
					>
						Симулювати сезон
					</ActionButton>
					<ActionButton
						onClick={() => sim("career")}
						processing={simming}
						disabled={props.gameOver}
						variant="secondary"
					>
						Симулювати всю кар'єру
					</ActionButton>
					<button
						className="btn btn-outline-secondary"
						onClick={async () => {
							const proceed = await confirm(
								"Припинити стежити за цим гравцем? Сам гравець залишиться в лізі.",
								{ okText: "Припинити" },
							);
							if (proceed) {
								await toWorker("career", "stopCareer", undefined);
							}
						}}
					>
						Інший гравець
					</button>
				</div>
			) : (
				<div className="alert alert-secondary mb-4">
					<h2 className="mb-2">Кар'єру завершено</h2>
					{devTrait ? (
						<p className={`mb-2 fw-bold ${TRAIT_TEXT[devTrait]?.className}`}>
							{TRAIT_TEXT[devTrait]?.text}
						</p>
					) : null}
					<p className="mb-2">
						Сезонів: {seasonsPlayed} · Піковий рейтинг: {peakOvr}
						{p.hof ? " · Зала слави" : ""}
					</p>
					<button
						className="btn btn-primary"
						onClick={async () => {
							await toWorker("career", "stopCareer", undefined);
						}}
					>
						Почати нову кар'єру
					</button>
				</div>
			)}

			<div className="row">
				<div className="col-md-6 mb-3">
					<h2>Підсумок</h2>
					<ul className="list-unstyled">
						<li>Сезонів у лізі: {seasonsPlayed}</li>
						<li>Піковий рейтинг: {peakOvr}</li>
						{details.championships > 0 ? (
							<li>
								Чемпіонських титулів: <b>{details.championships}</b>
							</li>
						) : null}
						{details.allStars > 0 ? (
							<li>Матчів усіх зірок: {details.allStars}</li>
						) : null}
						<li>
							Усього: {details.careerTotals.pts.toLocaleString("uk-UA")} оч.,{" "}
							{details.careerTotals.trb.toLocaleString("uk-UA")} підб.,{" "}
							{details.careerTotals.ast.toLocaleString("uk-UA")} пер.
						</li>
						{p.careerStats && (p.careerStats.gp ?? 0) > 0 ? (
							<li>
								Кар'єра: {p.careerStats.gp} ігор,{" "}
								{formatStat("pts", p.careerStats.pts)} оч.,{" "}
								{formatStat("trb", p.careerStats.trb)} підб.,{" "}
								{formatStat("ast", p.careerStats.ast)} пер. за гру
							</li>
						) : null}
						{teamsPlayedFor.length > 0 ? (
							<li>
								Команди:{" "}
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
					<h2>Нагороди</h2>
					{Object.keys(awardCounts).length === 0 ? (
						<p>Поки немає.</p>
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
							<h2>Характер</h2>
							<ul className="list-unstyled">
								{details.moodTraits.map((trait) => (
									<li key={trait}>{trait}</li>
								))}
							</ul>
						</div>
					) : null}
					{details.careerHighs.length > 0 ? (
						<div className="col-md-6 mb-3">
							<h2>Рекорди за гру</h2>
							<ul className="list-unstyled">
								{details.careerHighs.map((high) => (
									<li key={high.label}>
										{high.label}: <b>{high.value}</b>{" "}
										<span className="text-body-secondary">
											({high.season}
											{high.playoffs ? ", плей-оф" : ""})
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
					<h2>Сезон за сезоном</h2>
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
													{s.season} · {s.age} р. · {s.team}
												</b>
												{s.numTeams > 1 ? (
													<span className="text-body-secondary">
														{" "}
														(+{s.numTeams - 1} інш. команда)
													</span>
												) : null}
											</div>
											<div className="text-body-secondary">{s.role}</div>
										</div>
										<div className="fw-bold mb-1">{s.headline}</div>
										{s.gp === 0 ? (
											<div className="text-body-secondary">
												Не зіграв жодної гри
												{s.ovr !== undefined ? ` · OVR ${s.ovr}` : ""}
											</div>
										) : null}
										<div className={s.gp === 0 ? "d-none" : undefined}>
											{s.gp} ігор ({s.gs} у старті), {s.mpg.toFixed(1)} хв ·{" "}
											{s.ppg.toFixed(1)} оч, {s.rpg.toFixed(1)} підб,{" "}
											{s.apg.toFixed(1)} пер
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
											Команда:{" "}
											{s.won !== undefined ? `${s.won}-${s.lost}` : "?"}
											{s.playoffText ? ` · ${s.playoffText}` : ""}
											{s.playoffGp > 0
												? ` · плей-оф: ${s.playoffGp} ігор, ${s.playoffPpg.toFixed(1)} оч`
												: ""}
										</div>
										{s.awards.length > 0 ? (
											<div className="text-success">
												Нагороди: {s.awards.join(", ")}
											</div>
										) : null}
										{s.milestones.length > 0 ? (
											<div className="text-primary">
												Віхи: {s.milestones.join(", ")}
											</div>
										) : null}
										{s.injuries.length > 0 ? (
											<div className="text-danger">
												Травми (пропущено {s.gamesInjured} ігор):{" "}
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

			<h2>Розвиток рейтингів</h2>
			<div className="table-responsive mb-4">
				<table className="table table-sm table-striped table-hover text-center">
					<thead>
						<tr>
							<th>Сезон</th>
							<th>Вік</th>
							<th>Поз</th>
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
				title="Статистика (регулярний сезон)"
				rows={p.stats}
				career={p.careerStats}
				stats={stats}
			/>
			<StatsTable
				title="Статистика (плей-оф)"
				rows={p.statsPlayoffs}
				career={p.careerStatsPlayoffs}
				stats={stats}
			/>

			{contracts.length > 0 ? (
				<>
					<h2>Контракти</h2>
					<div className="table-responsive mb-4">
						<table className="table table-sm table-striped">
							<thead>
								<tr>
									<th>Сезони</th>
									<th>Тип</th>
									<th>За рік</th>
									<th>Усього</th>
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
					<h2>Травми</h2>
					<ul className="mb-4">
						{p.injuries.map((injury: any, i: number) => (
							<li key={i}>
								{injury.season}: {injury.type} ({injury.games} ігор)
							</li>
						))}
					</ul>
				</>
			) : null}

			<h2>Хроніка кар'єри</h2>
			{events.length === 0 ? (
				<p>Поки нічого не сталося.</p>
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
							<th>Сезон</th>
							<th>Команда</th>
							<th>Вік</th>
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
								<td>Кар'єра</td>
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
