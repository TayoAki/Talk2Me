import { useId } from "react";

/** The product name, drawn as text. */
const PRODUCT_NAME = "Marshmemos";

/** Brand gradient, as in scripts/generate-icons.py. */
const INDIGO = "#5B5BF6";
const VIOLET = "#A855F7";

/**
 * Marshmemos' wordmark in the brand gradient (the name is kept from Handy, which
 * this app is built on, to avoid churn). It fills `width`; `textLength` keeps
 * it inside the box whichever system font draws it.
 */
const HandyTextLogo = ({
  width,
  height,
  className,
}: {
  width?: number;
  height?: number;
  className?: string;
}) => {
  // useId has colons, which url(#…) references don't accept everywhere.
  const gradient = `t2m-wordmark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      width={width}
      height={height}
      className={className}
      viewBox="0 0 180 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={PRODUCT_NAME}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={INDIGO} />
          <stop offset="1" stopColor={VIOLET} />
        </linearGradient>
      </defs>
      <text
        x="2"
        y="34"
        textLength="176"
        lengthAdjust="spacing"
        className="font-display"
        fontSize="36"
        fontWeight="800"
        fill={`url(#${gradient})`}
      >
        {PRODUCT_NAME}
      </text>
    </svg>
  );
};

export default HandyTextLogo;
