import type { SVGProps } from "react";

type BrickUnitIconProps = SVGProps<SVGSVGElement> & { size?: number; strokeWidth?: number };

/** A building brick from the side with two studs: the unit of building bricks, understood without a word in any language. */
export function BrickUnitIcon({ size = 24, strokeWidth = 2, ...props }: BrickUnitIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M2 9h20v11H2Z" />
      <path d="M5 9V5h5v4" />
      <path d="M14 9V5h5v4" />
    </svg>
  );
}
