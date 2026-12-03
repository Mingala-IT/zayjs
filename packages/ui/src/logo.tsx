import type { SVGProps } from "react";
import { cn } from "./utils.js";

export interface ZayLogoProps extends Omit<SVGProps<SVGSVGElement>, "width" | "height"> {
  size?: number;
}

/**
 * ZayJS brand mark: black rounded square with a crisp white rounded hexagon
 * outline and a bold geometric Z centered inside.
 */
export function ZayLogo({ size = 32, className, ...props }: ZayLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="ZayJS"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect width="64" height="64" rx="14" fill="#000000" />
      <path
        d="M29 12.2 Q32 10.5 35 12.2 L47.6 19.5 Q50.6 21.25 50.6 24.7 L50.6 39.3 Q50.6 42.75 47.6 44.5 L35 51.8 Q32 53.5 29 51.8 L16.4 44.5 Q13.4 42.75 13.4 39.3 L13.4 24.7 Q13.4 21.25 16.4 19.5 Z"
        stroke="#FFFFFF"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 24 H40.5 L23.5 40 H40.5"
        stroke="#FFFFFF"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
