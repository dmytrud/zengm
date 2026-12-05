// Look of an esports wiki: dark header, wiki style tables and headings, and the page in a white box on a gray background. Uses Bootstrap's CSS variables where it can, so it works with both the light and the dark theme.

const css = `
:root {
	--moba-header-bg: #1f2429;
	--moba-header-bg-2: #2b3138;
	--moba-header-text: #e8eaed;
	--moba-accent: #3b8dd8;
	--moba-accent-dark: #2a6fb0;
	--moba-page-bg: #eef0f2;
	--moba-box-border: #c8ccd1;
	--moba-th-bg: #eaecf0;
	--moba-th-text: #202122;
	--moba-row-alt: #f8f9fa;
}
:root:has(link[href*="/dark-"]) {
	--moba-page-bg: #16191c;
	--moba-box-border: #3a4047;
	--moba-th-bg: #2b3138;
	--moba-th-text: #e8eaed;
	--moba-row-alt: rgba(255, 255, 255, 0.03);
}

body {
	background-color: var(--moba-page-bg) !important;
}

/* Header */
.navbar.fixed-top {
	background: linear-gradient(180deg, var(--moba-header-bg-2), var(--moba-header-bg)) !important;
	border-bottom: 3px solid var(--moba-accent) !important;
}
.navbar.fixed-top .navbar-brand,
.navbar.fixed-top .nav-link,
.navbar.fixed-top .logo-text,
.navbar.fixed-top .dropdown-toggle {
	color: var(--moba-header-text) !important;
}
.navbar.fixed-top .nav-link:hover,
.navbar.fixed-top .dropdown-toggle:hover,
.navbar.fixed-top .show > .dropdown-toggle {
	color: #fff !important;
	background-color: rgba(255, 255, 255, 0.08);
}
.navbar.fixed-top .dropdown-links .nav-link,
.navbar.fixed-top .dropdown-links .dropdown-toggle {
	font-weight: 600;
	text-transform: uppercase;
	font-size: 0.75rem;
	letter-spacing: 0.03em;
}
.navbar.fixed-top .logo-text {
	font-weight: 700;
	letter-spacing: 0.02em;
}
.navbar.fixed-top .navbar-toggler {
	border-color: rgba(255, 255, 255, 0.25);
}
.navbar.fixed-top .navbar-toggler-icon {
	filter: invert(1);
}
.navbar.fixed-top .text-body-secondary {
	color: #aab2bb !important;
}
#play-button {
	background-color: var(--moba-accent) !important;
	border-color: var(--moba-accent) !important;
	color: #fff !important;
	font-weight: 600;
}
#play-button:hover {
	background-color: var(--moba-accent-dark) !important;
}
.navbar.fixed-top .play-button-wrapper,
.navbar.fixed-top .play-button-wrapper > * {
	background-color: transparent !important;
}

@keyframes moba-logo-spin {
	from { transform: rotateY(0deg); }
	to { transform: rotateY(360deg); }
}
.navbar.fixed-top .nav-link.show,
.navbar.fixed-top .dropdown-toggle.show,
.navbar.fixed-top .show > .nav-link {
	color: #fff !important;
	background-color: rgba(255, 255, 255, 0.12) !important;
}
.navbar.fixed-top .nav-item.show,
.navbar.fixed-top .nav-item.dropdown:hover {
	background-color: transparent !important;
}
.navbar.fixed-top .dropdown-toggle.show {
	color: #fff !important;
	background-color: rgba(255, 255, 255, 0.12) !important;
}

/* Dropdown menus: plain lists with a colored top border, like wiki navigation boxes */
.dropdown-menu {
	border-radius: 0 !important;
	border: 1px solid var(--moba-box-border) !important;
	border-top: 3px solid var(--moba-accent) !important;
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
	padding: 0.25rem 0;
}
.dropdown-item {
	padding: 0.3rem 1rem;
}
.dropdown-item:hover {
	background-color: var(--moba-th-bg) !important;
	color: var(--moba-accent) !important;
}

/* Sidebar: navigation box */
.sidebar, .sidebar-inner {
	background-color: var(--bs-body-bg) !important;
}
.sidebar-inner {
	border-right: 1px solid var(--moba-box-border) !important;
}
.sidebar-heading {
	color: var(--moba-th-text) !important;
	background-color: var(--moba-th-bg);
	font-weight: 700 !important;
	margin-top: 0.5rem !important;
	padding-top: 0.2rem !important;
	padding-bottom: 0.2rem !important;
	border-top: 1px solid var(--moba-box-border);
	border-bottom: 1px solid var(--moba-box-border);
}
.sidebar-inner .nav-link {
	font-weight: 400 !important;
	color: var(--moba-accent) !important;
}
.sidebar-inner .nav-link.active {
	font-weight: 700 !important;
	color: var(--bs-body-color) !important;
	background-color: transparent !important;
	border-left: 3px solid var(--moba-accent);
}

/* Page title, like a wiki article title */
.title-bar {
	background-color: transparent !important;
	border-bottom: none !important;
}
.title-bar h1 {
	font-family: "Linux Libertine", Georgia, Times, serif;
	font-weight: 400;
	font-size: 1.9rem;
}

/* The page itself: a white box */
#actual-actual-content {
	background-color: var(--bs-body-bg);
	border: 1px solid var(--moba-box-border);
	padding: 1rem 1.25rem;
	margin-bottom: 1rem;
}

/* Section headings with a line under them */
#actual-actual-content h2 {
	font-family: "Linux Libertine", Georgia, Times, serif;
	font-weight: 400;
	font-size: 1.45rem;
	border-bottom: 1px solid var(--moba-box-border);
	padding-bottom: 0.15rem;
	margin-bottom: 0.6rem;
}
#actual-actual-content h3 {
	font-weight: 700;
	font-size: 1.1rem;
}

/* Wiki tables */
#actual-actual-content .table {
	border: 1px solid var(--moba-box-border);
	--bs-table-striped-bg: var(--moba-row-alt);
}
#actual-actual-content .table > thead > tr > th,
#actual-actual-content .table > tfoot > tr > th {
	background-color: var(--moba-th-bg) !important;
	color: var(--moba-th-text);
	border: 1px solid var(--moba-box-border);
	font-weight: 700;
	text-align: center;
	vertical-align: middle;
}
#actual-actual-content .table > tbody > tr > td,
#actual-actual-content .table > tbody > tr > th {
	border-left: 1px solid var(--moba-box-border);
	border-right: 1px solid var(--moba-box-border);
}
#actual-actual-content .table-hover > tbody > tr:hover > * {
	--bs-table-bg-state: rgba(59, 141, 216, 0.1);
}

/* Cards and boxes look like wiki panels */
#actual-actual-content .card {
	border-radius: 0;
	border-color: var(--moba-box-border);
}
#actual-actual-content .card-header {
	background-color: var(--moba-th-bg);
	font-weight: 700;
	border-radius: 0 !important;
}
.btn {
	border-radius: 2px;
}
.badge {
	border-radius: 2px;
}

/* Wiki style info box, used on player and team pages */
.moba-infobox {
	border: 1px solid var(--moba-box-border);
	background-color: var(--bs-body-bg);
	width: 300px;
	max-width: 100%;
	font-size: 0.8125rem;
}
.moba-infobox-title {
	background-color: var(--moba-header-bg);
	color: #fff;
	font-weight: 700;
	font-size: 1rem;
	text-align: center;
	padding: 0.35rem;
	border-bottom: 3px solid var(--moba-accent);
}
.moba-infobox-section {
	background-color: var(--moba-th-bg);
	color: var(--moba-th-text);
	font-weight: 700;
	text-align: center;
	padding: 0.2rem;
	border-top: 1px solid var(--moba-box-border);
	border-bottom: 1px solid var(--moba-box-border);
}
.moba-infobox-row {
	display: flex;
	padding: 0.2rem 0.5rem;
	border-top: 1px solid var(--moba-row-alt);
}
.moba-infobox-row > :first-child {
	font-weight: 700;
	width: 40%;
	flex-shrink: 0;
}
.moba-infobox-picture {
	display: flex;
	justify-content: center;
	padding: 0.5rem;
}

/* Footer */
footer, .footer {
	font-size: 0.75rem;
}
`;

export const applyMobaTheme = () => {
	const style = document.createElement("style");
	style.id = "moba-theme";
	style.textContent = css;
	document.head.append(style);
	document.body.classList.add("moba-theme");
};
