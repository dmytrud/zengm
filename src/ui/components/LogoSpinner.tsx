import clsx from "clsx";
import type { CSSProperties } from "react";
import { getLogoSpinnerUrl } from "../../../common/logoSpinners.ts";

// moba: a shield with a diagonal lane, instead of a ball
const MOBA_LOGO = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M16 1 29 6v9c0 8-5.5 13.5-13 16C8.5 28.5 3 23 3 15V6z" fill="#c23b3b" stroke="#fff" stroke-width="1.5"/><path d="M8 24 24 8" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><circle cx="10" cy="10" r="2.5" fill="#fff"/><circle cx="22" cy="22" r="2.5" fill="#fff"/></svg>',
)}`;

const LogoSpinner = ({
	alt = "",
	gold = false,
	size,
	spinning,
	style,
	title,
}: {
	alt?: string;
	gold?: boolean;
	size: number;
	spinning: boolean;
	style?: CSSProperties;
	title?: string;
}) => {
	return (
		<span
			className={clsx("logo-spinner", !spinning && "logo-spinner-paused")}
			style={{ "--logo-spinner-size": `${size}px`, ...style } as CSSProperties}
			title={title}
		>
			{__MOBA ? (
				<img
					alt={alt}
					src={MOBA_LOGO}
					style={{
						width: "var(--logo-spinner-size)",
						animation: spinning ? "moba-logo-spin 1s linear infinite" : "none",
					}}
				/>
			) : (
				<img alt={alt} src={getLogoSpinnerUrl(gold)} />
			)}
		</span>
	);
};

export default LogoSpinner;
