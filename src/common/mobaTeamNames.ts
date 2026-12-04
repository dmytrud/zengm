import { choice, shuffle } from "./random.ts";

// Random esports team names, like "Team Nova", "Crimson Wolves" or "Vortex Gaming"
const WORDS = [
	"Apex",
	"Arcadia",
	"Astral",
	"Aurora",
	"Avalanche",
	"Blaze",
	"Catalyst",
	"Cipher",
	"Cobalt",
	"Comet",
	"Cosmos",
	"Dynasty",
	"Echo",
	"Eclipse",
	"Empire",
	"Enigma",
	"Equinox",
	"Falcon",
	"Fusion",
	"Genesis",
	"Glacier",
	"Halcyon",
	"Horizon",
	"Hydra",
	"Inferno",
	"Infinity",
	"Kraken",
	"Legacy",
	"Liquidity",
	"Lunar",
	"Mirage",
	"Monolith",
	"Nebula",
	"Nemesis",
	"Neon",
	"Nova",
	"Obsidian",
	"Odyssey",
	"Omen",
	"Onyx",
	"Orbit",
	"Paragon",
	"Phantom",
	"Phoenix",
	"Pinnacle",
	"Prism",
	"Pulse",
	"Quasar",
	"Radiance",
	"Raptor",
	"Revenant",
	"Rogue",
	"Sentinel",
	"Serenity",
	"Spectre",
	"Sphinx",
	"Storm",
	"Summit",
	"Synergy",
	"Tempest",
	"Titan",
	"Torrent",
	"Valkyrie",
	"Vanguard",
	"Vertex",
	"Vortex",
	"Zenith",
	"Zephyr",
];
const ADJECTIVES = [
	"Ancient",
	"Black",
	"Blue",
	"Burning",
	"Crimson",
	"Cyber",
	"Dark",
	"Electric",
	"Eternal",
	"Frozen",
	"Golden",
	"Hidden",
	"Iron",
	"Lucky",
	"Mad",
	"Midnight",
	"Night",
	"Ruthless",
	"Savage",
	"Scarlet",
	"Shadow",
	"Silent",
	"Silver",
	"Steel",
	"Thunder",
	"Toxic",
	"Wild",
	"Winter",
];
const NOUNS = [
	"Bears",
	"Cobras",
	"Dragons",
	"Eagles",
	"Foxes",
	"Ghosts",
	"Giants",
	"Hawks",
	"Hounds",
	"Hunters",
	"Jackals",
	"Knights",
	"Lions",
	"Monks",
	"Ninjas",
	"Owls",
	"Panthers",
	"Pirates",
	"Ravens",
	"Rebels",
	"Ronin",
	"Samurai",
	"Serpents",
	"Sharks",
	"Spartans",
	"Tigers",
	"Vipers",
	"Warriors",
	"Wizards",
	"Wolves",
];
const SUFFIXES = ["Esports", "Gaming", "Club", "Squad", "Collective"];

const randomColor = () =>
	`#${Math.floor(Math.random() * 0xffffff)
		.toString(16)
		.padStart(6, "0")}`;

export const genMobaTeamNames = (num: number) => {
	const words = [...WORDS];
	shuffle(words);
	const used = new Set<string>();
	const usedAbbrevs = new Set<string>();
	const teams: {
		region: string;
		name: string;
		abbrev: string;
		pop: number;
		colors: [string, string, string];
	}[] = [];

	for (let i = 0; teams.length < num && i < num * 50; i++) {
		const type = Math.random();
		let region;
		let name;
		let abbrev;
		if (type < 0.35 && words.length > 0) {
			const word = words.pop()!;
			region = "Team";
			name = word;
			abbrev = word.slice(0, 3);
		} else if (type < 0.7) {
			region = choice(ADJECTIVES);
			name = choice(NOUNS);
			abbrev = `${region[0]}${name.slice(0, 2)}`;
		} else {
			region = words.pop() ?? choice(ADJECTIVES);
			name = choice(SUFFIXES);
			abbrev = `${region.slice(0, 2)}${name[0]}`;
		}

		const fullName = `${region} ${name}`;
		if (used.has(fullName)) {
			continue;
		}
		used.add(fullName);

		abbrev = abbrev.toUpperCase();
		let uniqueAbbrev = abbrev;
		for (let j = 2; usedAbbrevs.has(uniqueAbbrev); j++) {
			uniqueAbbrev = `${abbrev}${j}`;
		}
		usedAbbrevs.add(uniqueAbbrev);

		teams.push({
			region,
			name,
			abbrev: uniqueAbbrev,
			// Size of the fan base, which drives revenue. Most teams are small, a few are huge.
			pop: Math.round(10 * (0.5 + 12 * Math.random() ** 3)) / 10,
			colors: [randomColor(), randomColor(), randomColor()],
		});
	}

	return teams;
};
