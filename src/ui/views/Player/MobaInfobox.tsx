import type { ReactNode } from "react";
import { PLAYER } from "../../../common/constants.ts";
import { POSITION_NAMES } from "../../../common/constants.moba.ts";
import { signatureHeroes } from "../../../common/mobaHeroes.ts";
import type { Position } from "../../../common/types.moba.ts";
import { CountryFlag } from "../../components/CountryFlag.tsx";
import { PlayerPicture } from "../../components/PlayerPicture.tsx";
import { HeroName } from "../../components/BoxScore.moba.tsx";
import { helpers } from "../../util/helpers.ts";
import type { View } from "../../../common/types.ts";

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
	<div className="moba-infobox-row">
		<div>{label}:</div>
		<div>{children}</div>
	</div>
);

// Player info in a box on the side of the page, like on an esports wiki
export const MobaInfobox = ({
	contractInfo,
	player,
	retired,
	season,
	teamColors,
	teamJersey,
	teamName,
	teamURL,
}: Pick<
	View<"player">,
	"player" | "retired" | "teamColors" | "teamJersey" | "teamName" | "teamURL"
> & {
	contractInfo: ReactNode;
	season?: number;
}) => {
	const ratings = player.ratings.at(-1)!;
	const pos = ratings.pos as Position;

	let status;
	if (retired) {
		status = player.ageAtDeath !== null ? "Deceased" : "Retired";
	} else if (player.tid === PLAYER.FREE_AGENT) {
		status = "Free agent";
	} else {
		status = "Active";
	}

	const titles = player.awards.filter(
		(award) => award.type === "Won Championship",
	).length;
	const mvps = player.awards.filter(
		(award) => award.type === "Most Valuable Player",
	).length;

	const heroes = signatureHeroes(player.pid, ratings.hp ?? 50, pos);

	return (
		<div className="moba-infobox">
			<div className="moba-infobox-title">{player.name}</div>
			<div className="moba-infobox-picture">
				<div style={{ width: 120, height: 180 }}>
					<PlayerPicture
						face={player.face}
						imgURL={player.imgURL}
						colors={teamColors}
						jersey={teamJersey}
					/>
				</div>
			</div>
			<div className="moba-infobox-section">Player Information</div>
			<Row label="Name">{player.name}</Row>
			<Row label="Nationality">
				<a
					href={helpers.leagueUrl([
						"frivolities",
						"most",
						"country",
						window.encodeURIComponent(helpers.getCountry(player.born.loc)),
					])}
				>
					<CountryFlag className="me-1" country={player.born.loc} />
					{helpers.getCountry(player.born.loc)}
				</a>
			</Row>
			<Row label="Born">
				{player.born.year}
				{player.ageAtDeath === null || season !== undefined
					? ` (age ${player.age})`
					: null}
			</Row>
			{player.ageAtDeath !== null && season === undefined ? (
				<Row label="Died">
					{player.diedYear} ({player.ageAtDeath} years old)
				</Row>
			) : null}
			<Row label="Status">{status}</Row>
			<Row label="Role">
				{pos} {POSITION_NAMES[pos] ?? ""}
			</Row>
			<Row label="Team">
				{teamURL ? <a href={teamURL}>{teamName}</a> : teamName || "None"}
			</Row>
			{contractInfo ? <Row label="Contract">{contractInfo}</Row> : null}
			<Row label="Experience">
				{player.experience === 0
					? "Rookie"
					: `${player.experience} season${player.experience > 1 ? "s" : ""}`}
			</Row>
			{titles > 0 || mvps > 0 ? (
				<Row label="Achievements">
					{[
						titles > 0 ? `${titles}× champion` : null,
						mvps > 0 ? `${mvps}× MVP` : null,
					]
						.filter(Boolean)
						.join(", ")}
				</Row>
			) : null}
			<div className="moba-infobox-section">Signature Heroes</div>
			<div className="px-2 py-1">
				{heroes.map(({ hero }) => (
					<div key={hero.id}>
						<HeroName heroId={hero.id} />
					</div>
				))}
			</div>
		</div>
	);
};
