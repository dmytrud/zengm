import { deploy } from "./lib/deploy.ts";
import { BASE_SPORTS } from "./lib/getSport.ts";
import { generateVersionNumber } from "./build/generateVersionNumber.ts";

const versionNumber = generateVersionNumber();

for (const sport of BASE_SPORTS) {
	await deploy(sport, versionNumber);
}
