import { Mic } from "lucide-react";

/**
 * Marshmemos' microphone mark, used as the General icon and on the file-drop
 * overlay. The name is kept from Handy's hand icon to avoid churn.
 */
const HandyHand = ({
  width,
  height,
  className,
}: {
  width?: number | string;
  height?: number | string;
  className?: string;
}) => (
  <Mic
    width={width || 24}
    height={height || 24}
    className={className}
    aria-hidden="true"
  />
);

export default HandyHand;
