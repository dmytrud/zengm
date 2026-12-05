// Career development model for moba players.
//
// Every player has a talent level, a ceiling (the best ovr they can reach, which they may never get to), and a hidden trait. Most players are normal, some are busts (they look like they have a high ceiling, but they grow slowly and their real ceiling is lower) and some are gems (the opposite). Scouts only see the ceiling without the trait, until the trait is revealed later in the player's career.

export type CareerZone = "growth" | "peak" | "decline" | "veteran";

export type MobaTrait = "bust" | "gem" | "normal";

// Stored on each ratings row (copied from season to season), so it also goes along when ratings are copied to simulate future development
export type MobaDevProfile = {
	// 0 to 1, how fast the player grows towards their ceiling
	tal: number;
	// Real ceiling, including the trait
	ceil: number;
	// Ceiling as scouts see it, without the trait
	ceilBase: number;
	trait: MobaTrait;
	traitShown: boolean;
};

export const CAREER_ZONES: Record<
	CareerZone,
	{ name: string; description: string; color: string }
> = {
	growth: {
		name: "Growth",
		description:
			"Young player. Talented players improve fast and a lot, less talented ones barely improve.",
		color: "success",
	},
	peak: {
		name: "Peak",
		description: "Prime of the career. Ratings stay about the same.",
		color: "primary",
	},
	decline: {
		name: "Decline",
		description:
			"Reflexes and mechanics start to fade, game knowledge holds up better.",
		color: "warning",
	},
	veteran: {
		name: "Veteran",
		description: "End of the career. Ratings fall every season.",
		color: "danger",
	},
};

export const TRAITS: Record<
	Exclude<MobaTrait, "normal">,
	{ name: string; description: string; color: string }
> = {
	bust: {
		name: "Bust",
		description:
			"Turned out to be a bust: grows slower than expected and will never reach the potential scouts saw.",
		color: "danger",
	},
	gem: {
		name: "Hidden gem",
		description:
			"Turned out to be a hidden gem: grows faster than expected and can go beyond the potential scouts saw.",
		color: "success",
	},
};

export const getCareerZone = (age: number): CareerZone => {
	if (age <= 21) {
		return "growth";
	}
	if (age <= 25) {
		return "peak";
	}
	if (age <= 29) {
		return "decline";
	}
	return "veteran";
};

// The trait is always known by this age, and can come out earlier
export const TRAIT_REVEAL_AGE = 22;
