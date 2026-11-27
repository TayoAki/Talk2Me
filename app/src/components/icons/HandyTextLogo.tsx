/** The product name, drawn as text. */
const PRODUCT_NAME = "Talk2Me";

/**
 * Talk2Me's wordmark (the name is kept from Handy, which this app is built
 * on, to avoid churn). It fills `width`; `textLength` keeps it inside the box
 * whichever system font draws it.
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
      <text
        x="2"
        y="34"
        textLength="176"
        lengthAdjust="spacing"
        className="logo-primary font-display"
        fontSize="36"
        fontWeight="800"
        style={{
          stroke: "var(--color-wordmark-stroke)",
          strokeWidth: 2.5,
          strokeLinejoin: "round",
          paintOrder: "stroke",
        }}
      >
        {PRODUCT_NAME}
      </text>
    </svg>
  );
};

export default HandyTextLogo;
