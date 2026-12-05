// Dark esports manager look: dark panels, bright accents, compact uppercase headings. Built on top of Bootstrap's dark theme, which is turned on by default for moba.

const css = `
:root {
	--moba-bg: #0d1117;
	--moba-panel: #151b23;
	--moba-panel-2: #1c2430;
	--moba-border: #2a3441;
	--moba-text: #e6edf3;
	--moba-muted: #8b98a8;
	--moba-accent: #f0a020;
	--moba-accent-2: #38b6ff;
}

body {
	background-color: var(--moba-bg) !important;
	color: var(--moba-text);
}

/* Header */
.navbar.fixed-top {
	background: linear-gradient(180deg, #19212b, #10151c) !important;
	border-bottom: 2px solid var(--moba-accent) !important;
}
.navbar.fixed-top .navbar-brand,
.navbar.fixed-top .nav-link,
.navbar.fixed-top .logo-text,
.navbar.fixed-top .dropdown-toggle {
	color: var(--moba-text) !important;
}
.navbar.fixed-top .nav-link:hover,
.navbar.fixed-top .dropdown-toggle:hover,
.navbar.fixed-top .nav-link.show,
.navbar.fixed-top .dropdown-toggle.show {
	color: var(--moba-accent) !important;
	background-color: transparent !important;
}
.navbar.fixed-top .nav-item.show,
.navbar.fixed-top .nav-item.dropdown:hover {
	background-color: transparent !important;
}
.navbar.fixed-top .dropdown-links .nav-link,
.navbar.fixed-top .dropdown-links .dropdown-toggle {
	font-weight: 700;
	text-transform: uppercase;
	font-size: 0.75rem;
	letter-spacing: 0.06em;
}
.navbar.fixed-top .logo-text {
	font-weight: 800;
	letter-spacing: 0.08em;
	text-transform: uppercase;
}
.navbar.fixed-top .text-body-secondary {
	color: var(--moba-muted) !important;
}
#play-button {
	background: linear-gradient(180deg, #ffb52e, #e08e0b) !important;
	border: none !important;
	color: #111 !important;
	font-weight: 800;
	text-transform: uppercase;
	letter-spacing: 0.05em;
}
.navbar.fixed-top .play-button-wrapper,
.navbar.fixed-top .play-button-wrapper > * {
	background-color: transparent !important;
}
@keyframes moba-logo-spin {
	from { transform: rotateY(0deg); }
	to { transform: rotateY(360deg); }
}

.dropdown-menu {
	background-color: var(--moba-panel-2) !important;
	border: 1px solid var(--moba-border) !important;
	border-top: 2px solid var(--moba-accent) !important;
	border-radius: 0 0 4px 4px !important;
	box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
}
.dropdown-item {
	color: var(--moba-text) !important;
}
.dropdown-item:hover, .dropdown-item.active {
	background-color: rgba(240, 160, 32, 0.12) !important;
	color: var(--moba-accent) !important;
}

/* Sidebar */
.sidebar, .sidebar-inner {
	background-color: #10151c !important;
}
.sidebar-inner {
	border-right: 1px solid var(--moba-border) !important;
}
.sidebar-heading {
	color: var(--moba-muted) !important;
	font-weight: 800 !important;
	letter-spacing: 0.08em;
}
.sidebar-inner .nav-link {
	color: var(--moba-text) !important;
	font-weight: 500 !important;
}
.sidebar-inner .nav-link:hover {
	background-color: rgba(255, 255, 255, 0.05) !important;
}
.sidebar-inner .nav-link.active {
	color: var(--moba-accent) !important;
	background-color: rgba(240, 160, 32, 0.1) !important;
	box-shadow: inset 3px 0 0 var(--moba-accent);
}

/* Page */
.title-bar {
	background-color: transparent !important;
	border-bottom: 1px solid var(--moba-border) !important;
}
.title-bar h1 {
	font-weight: 800;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	font-size: 1.5rem;
}
#actual-actual-content h2 {
	font-weight: 800;
	text-transform: uppercase;
	letter-spacing: 0.05em;
	font-size: 1.05rem;
	color: var(--moba-text);
	border-left: 3px solid var(--moba-accent);
	padding-left: 0.5rem;
	margin-bottom: 0.6rem;
}
a {
	color: var(--moba-accent-2);
}

/* Tables look like panels */
#actual-actual-content .table {
	--bs-table-bg: var(--moba-panel);
	--bs-table-striped-bg: #18202a;
	--bs-table-hover-bg: rgba(56, 182, 255, 0.08);
	border: 1px solid var(--moba-border);
}
#actual-actual-content .table > thead > tr > th,
#actual-actual-content .table > tfoot > tr > th {
	background-color: var(--moba-panel-2) !important;
	color: var(--moba-muted);
	text-transform: uppercase;
	font-size: 0.7rem;
	letter-spacing: 0.05em;
	border-bottom: 1px solid var(--moba-border);
}
#actual-actual-content .card {
	background-color: var(--moba-panel);
	border-color: var(--moba-border);
}
.btn-light-bordered, .btn-secondary {
	background-color: var(--moba-panel-2) !important;
	border-color: var(--moba-border) !important;
	color: var(--moba-text) !important;
}
.btn-primary, .btn-success {
	background: linear-gradient(180deg, #ffb52e, #e08e0b) !important;
	border: none !important;
	color: #111 !important;
	font-weight: 700;
}

/* Player page info box */
.moba-infobox {
	background-color: var(--moba-panel);
	border: 1px solid var(--moba-border);
	border-radius: 4px;
	width: 300px;
	max-width: 100%;
	overflow: hidden;
}
.moba-infobox-title {
	background: linear-gradient(90deg, #2a1f0a, var(--moba-panel-2));
	border-bottom: 2px solid var(--moba-accent);
	color: var(--moba-text);
	font-weight: 800;
	text-transform: uppercase;
	letter-spacing: 0.05em;
	text-align: center;
	padding: 0.4rem;
}
.moba-infobox-section {
	background-color: var(--moba-panel-2);
	color: var(--moba-muted);
	font-weight: 800;
	font-size: 0.7rem;
	text-transform: uppercase;
	letter-spacing: 0.08em;
	text-align: center;
	padding: 0.25rem;
}
.moba-infobox-row {
	display: flex;
	padding: 0.2rem 0.6rem;
	border-top: 1px solid rgba(255, 255, 255, 0.04);
}
.moba-infobox-row > :first-child {
	color: var(--moba-muted);
	width: 40%;
	flex-shrink: 0;
}
.moba-infobox-picture {
	display: flex;
	justify-content: center;
	padding: 0.5rem;
	background: radial-gradient(circle, #222c38, var(--moba-panel));
}

/* Live match */
.moba-match {
	color: var(--moba-text);
}
.moba-scoreboard {
	position: relative;
	display: grid;
	grid-template-columns: 1fr auto 1fr;
	align-items: center;
	background: linear-gradient(90deg, rgba(47, 191, 113, 0.18), var(--moba-panel) 35%, var(--moba-panel) 65%, rgba(229, 72, 77, 0.18));
	border: 1px solid var(--moba-border);
	border-radius: 6px;
	padding: 0.5rem 1rem;
	margin-bottom: 0.75rem;
}
.moba-score-team {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
}
.moba-score-team:nth-child(2) {
	order: 3;
}
.moba-score-clock {
	order: 2;
	text-align: center;
	font-weight: 800;
	font-size: 1.3rem;
	font-variant-numeric: tabular-nums;
	padding: 0 1.5rem;
	color: var(--moba-accent);
}
.moba-score-abbrev {
	font-size: 1.4rem;
	font-weight: 900;
	letter-spacing: 0.05em;
}
.moba-score-sub {
	font-size: 0.7rem;
	color: var(--moba-muted);
	text-transform: uppercase;
	letter-spacing: 0.05em;
	font-weight: 600;
}
.moba-score-kills {
	font-size: 2.4rem;
	font-weight: 900;
	font-variant-numeric: tabular-nums;
	line-height: 1;
}
.moba-match-grid {
	display: grid;
	grid-template-columns: minmax(180px, 1fr) minmax(260px, 1.35fr) minmax(180px, 1fr);
	gap: 0.75rem;
	margin-bottom: 0.75rem;
}
@media (max-width: 991px) {
	.moba-match-grid {
		grid-template-columns: 1fr 1fr;
	}
	.moba-map-wrapper {
		grid-column: 1 / 3;
		order: -1;
	}
}
.moba-panel {
	background-color: var(--moba-panel);
	border: 1px solid var(--moba-border);
	border-radius: 6px;
	overflow: hidden;
}
.moba-panel-title {
	background-color: var(--moba-panel-2);
	padding: 0.35rem 0.6rem;
	font-weight: 800;
	font-size: 0.75rem;
	text-transform: uppercase;
	letter-spacing: 0.06em;
	border-bottom: 2px solid var(--moba-border);
}
.moba-panel-title a {
	color: var(--moba-text);
}
.moba-side-dot {
	display: inline-block;
	width: 10px;
	height: 10px;
	border-radius: 50%;
	flex-shrink: 0;
}
.moba-player-row {
	display: flex;
	gap: 0.5rem;
	align-items: center;
	padding: 0.35rem 0.6rem;
	border-top: 1px solid rgba(255, 255, 255, 0.04);
	transition: opacity 0.4s, filter 0.4s;
}
.moba-player-row.moba-dead {
	opacity: 0.45;
	filter: grayscale(1);
}
.moba-role {
	font-weight: 900;
	font-size: 0.7rem;
	color: var(--moba-muted);
	background-color: var(--moba-panel-2);
	border: 1px solid var(--moba-border);
	border-radius: 3px;
	padding: 0.15rem 0.3rem;
}
.moba-hero-name {
	font-weight: 700;
}
.moba-kda {
	font-weight: 700;
	font-variant-numeric: tabular-nums;
}
.moba-sub {
	font-size: 0.7rem;
	color: var(--moba-muted);
}
.moba-sub a {
	color: var(--moba-muted);
}
.moba-respawn {
	color: #ff6b6b;
	font-weight: 700;
}
.moba-nw-bar {
	height: 3px;
	background-color: rgba(255, 255, 255, 0.06);
	margin-top: 2px;
	border-radius: 2px;
	overflow: hidden;
}
.moba-nw-bar > div {
	height: 100%;
	transition: width 0.6s;
}
.moba-bans {
	font-size: 0.7rem;
	color: var(--moba-muted);
	padding: 0.35rem 0.6rem;
	border-top: 1px solid var(--moba-border);
}
.moba-map-wrapper {
	background-color: var(--moba-panel);
	border: 1px solid var(--moba-border);
	border-radius: 6px;
	padding: 4px;
}
.moba-minimap {
	width: 100%;
	display: block;
	border-radius: 4px;
}
.moba-hero-token {
	transition: transform 0.9s ease-in-out, opacity 0.4s;
}
@keyframes moba-flash {
	from { r: 2; opacity: 1; }
	to { r: 12; opacity: 0; }
}
.moba-flash {
	animation: moba-flash 1.2s ease-out infinite;
}
`;

export const applyMobaTheme = () => {
	// Dark theme by default, unless the user picked a theme in the settings
	try {
		if (localStorage.getItem("theme") === null) {
			localStorage.setItem("theme", "dark");
			if (window.themeCSSLink && window.getThemeFilename) {
				window.themeCSSLink.href = window.getThemeFilename("dark");
			}
		}
	} catch {}

	const style = document.createElement("style");
	style.id = "moba-theme";
	style.textContent = css;
	document.head.append(style);
	document.body.classList.add("moba-theme");
};
