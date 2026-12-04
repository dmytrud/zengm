import { getBaseSport, type Sport } from "./getSport.ts";

export const bySport = <T>(
	sport: Sport,
	object:
		| {
				baseball: T;
				basketball: T;
				football: T;
				hockey: T;
				moba?: T;
				default?: T;
		  }
		| {
				baseball?: T;
				basketball?: T;
				football?: T;
				hockey?: T;
				moba?: T;
				default: T;
		  },
): T => {
	if (Object.hasOwn(object, sport)) {
		return (object as any)[sport];
	}

	// Variants like moba fall back to their base sport
	const baseSport = getBaseSport(sport);
	if (Object.hasOwn(object, baseSport)) {
		return (object as any)[baseSport];
	}

	if (Object.hasOwn(object, "default")) {
		return (object as any).default;
	}

	throw new Error("No value for sport and no default");
};
