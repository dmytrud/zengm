import type { MobaPlayByPlayEvent } from "../../worker/core/GameSim.moba/index.ts";
import {
	LiveGamePlaybackBase,
	type LiveGameBoxScore,
	type LiveGameEntry,
	type LiveGameFastForward,
} from "./LiveGamePlaybackBase.ts";

const LIVE_PLAYER_STATS = ["k", "d", "a", "lh", "dn", "gold", "xp", "nw"];
const LIVE_TEAM_STATS = ["tw", "rax", "rosh", "gold", "a", "d"];
const RESET_PLAYER_STATS = [
	...LIVE_PLAYER_STATS,
	...["hd", "td", "hh", "obs", "sen", "stun", "fb", "w", "min"],
];
const RESET_TEAM_STATS = [
	...LIVE_TEAM_STATS,
	...["k", "pts", "lh", "xp", "hd", "td", "hh", "obs", "fb", "min"],
];

type Player = { pid: number; name: string; [key: string]: any };
type Team = {
	players: Player[];
	pts: number;
	ptsQtrs: number[];
	[key: string]: any;
};

type BoxScore = LiveGameBoxScore<Team> & { [key: string]: any };

// Plays back a map from its event log. Each event has the stats so far, so the box score just copies them.
export class LiveGamePlaybackMoba extends LiveGamePlaybackBase<any, BoxScore> {
	override sportState: undefined = undefined;

	// Final stats, shown once the map is over
	private readonly finalTeams: Team[];

	constructor(boxScore: BoxScore, events: any[]) {
		super(boxScore, events);
		this.finalTeams = structuredClone(boxScore.teams);
		boxScore.time = "0:00";
		boxScore.quarter = "";
		boxScore.quarterShort = "";
		for (const t of boxScore.teams) {
			for (const key of RESET_TEAM_STATS) {
				t[key] = 0;
			}
			for (const p of t.players) {
				for (const key of RESET_PLAYER_STATS) {
					p[key] = 0;
				}
			}
		}
	}

	protected override processEvent(
		e: MobaPlayByPlayEvent,
	): LiveGameEntry | undefined {
		const { boxScore } = this;
		boxScore.time = `${e.time}:00`;

		if (e.type === "gameOver") {
			// Everything, including stats that are not tracked live
			boxScore.teams.forEach((t, i) => {
				Object.assign(t, this.finalTeams[i]);
			});
			return {
				t: e.t,
				text: <b>Game over</b>,
				textOnly: true,
			};
		}

		boxScore.teams[0].k = e.kills[0];
		boxScore.teams[1].k = e.kills[1];
		if (e.teams) {
			e.teams.forEach((values, i) => {
				const t = boxScore.teams[i]!;
				LIVE_TEAM_STATS.forEach((key, j) => {
					t[key] = values[j];
				});
			});
		}
		if (e.players) {
			for (const [pid, values] of Object.entries(e.players)) {
				const p = this.playersByPid[Number(pid)];
				if (p) {
					LIVE_PLAYER_STATS.forEach((key, j) => {
						p[key] = values[j];
					});
					p.min = e.time;
				}
			}
		}

		const lead = e.goldLead;
		const leadText =
			e.type === "event" && Math.abs(lead) >= 1000
				? ` (gold lead: ${boxScore.teams[lead > 0 ? 0 : 1].abbrev} +${(Math.abs(lead) / 1000).toFixed(1)}k)`
				: "";

		return {
			t: e.t,
			text: e.important ? (
				<b>
					{e.text}
					{leadText}
				</b>
			) : (
				<>
					{e.text}
					<span className="text-body-secondary">{leadText}</span>
				</>
			),
			textOnly: e.type === "draft",
		};
	}

	protected override getClockText() {
		return this.boxScore.time;
	}

	override getFastForwards(): LiveGameFastForward[] {
		const minuteNow = () => Number.parseInt(this.boxScore.time);
		return [
			{
				label: "Skip the draft",
				keyboardShortcut: "q",
				start: () => () => {
					const next = this.peek();
					return next === undefined || next.type !== "draft";
				},
			},
			{
				label: "5 minutes",
				keyboardShortcut: "s",
				start: () => {
					const target = minuteNow() + 5;
					return () => {
						const next = this.peek();
						return next === undefined || next.time >= target;
					};
				},
			},
			{
				label: "Next big moment",
				keyboardShortcut: "g",
				start: () => {
					let first = true;
					return () => {
						if (first) {
							first = false;
							return false;
						}
						const next = this.peek();
						return next === undefined || next.important === true;
					};
				},
			},
		];
	}

	private peek(): MobaPlayByPlayEvent | undefined {
		for (const e of this.upcomingEvents()) {
			return e as unknown as MobaPlayByPlayEvent;
		}
		return undefined;
	}
}
