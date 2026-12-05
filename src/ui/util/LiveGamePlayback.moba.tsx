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

export type MobaLiveState = {
	minute: number;
	draftDone: boolean;
	// pid to hero, as the draft goes
	picked: Record<number, number>;
	bans: [number[], number[]];
	// See MobaPlayByPlayEvent.map
	map: [number[], number[]];
	// Gold lead of the first team over time
	gold: { time: number; lead: number }[];
	// Minute each dead hero comes back
	deadUntil: Record<number, number>;
	// Last thing that happened, to move heroes on the map
	last:
		| {
				kind: string;
				t: 0 | 1 | undefined;
				lane: string | undefined;
				time: number;
		  }
		| undefined;
};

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
		boxScore.moba = {
			minute: 0,
			draftDone: false,
			picked: {},
			bans: [[], []],
			map: [
				[3, 3, 3, 1, 1, 1, 2, 1],
				[3, 3, 3, 1, 1, 1, 2, 1],
			],
			gold: [{ time: 0, lead: 0 }],
			deadUntil: {},
			last: undefined,
		} satisfies MobaLiveState;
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
		const moba = boxScore.moba as MobaLiveState;
		moba.minute = e.time;

		if (e.type === "draft") {
			if (
				e.draftType === "pick" &&
				e.pid !== undefined &&
				e.heroId !== undefined
			) {
				moba.picked[e.pid] = e.heroId;
			} else if (
				e.draftType === "ban" &&
				e.heroId !== undefined &&
				e.t !== undefined
			) {
				moba.bans[e.t].push(e.heroId);
			}
		} else {
			moba.draftDone = true;
		}
		if (e.map) {
			moba.map = e.map;
		}
		if (e.type === "event" || e.type === "tick") {
			const prev = moba.gold.at(-1);
			if (prev && prev.time === e.time) {
				prev.lead = e.goldLead;
			} else {
				moba.gold.push({ time: e.time, lead: e.goldLead });
			}
		}
		if (e.dead) {
			const respawn = e.time >= 30 ? 2 : 1;
			for (const pid of e.dead) {
				moba.deadUntil[pid] = e.time + respawn;
			}
		}
		if (e.type === "event" && e.kind) {
			moba.last = { kind: e.kind, t: e.t, lane: e.lane, time: e.time };
		}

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

		if (e.type === "tick") {
			this.copyStats(e);
			return {
				t: undefined,
				text: "",
				textOnly: true,
				hidden: true,
			};
		}

		this.copyStats(e);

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

	private copyStats(e: MobaPlayByPlayEvent) {
		const { boxScore } = this;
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
