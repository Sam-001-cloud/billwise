import * as React from "react";

type Props = {
  className?: string;
  /**
   * Visual-only mark (no wordmark). Useful for app icons / loaders.
   */
  markOnly?: boolean;
  /**
   * Controls the height in pixels. Width scales automatically.
   */
  height?: number;
};

export function BillWiseLogo({ className, markOnly, height = 28 }: Props) {
  const id = React.useId();
  const g1 = `${id}-g1`;
  const g2 = `${id}-g2`;

  return (
    <div className={className} style={{ height }}>
      <div className="flex items-center gap-2" style={{ height }}>
        <svg
          width={height}
          height={height}
          viewBox="0 0 32 32"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={g1} x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#16c1b6" />
              <stop offset="1" stopColor="#0d9289" />
            </linearGradient>
            <linearGradient id={g2} x1="0" x2="1" y1="1" y2="0">
              <stop offset="0" stopColor="#22d3ee" stopOpacity="0.95" />
              <stop offset="1" stopColor="#34d399" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {/* Card */}
          <rect
            x="5"
            y="4"
            width="22"
            height="24"
            rx="7"
            fill={`url(#${g1})`}
          />
          {/* Inner glass highlight */}
          <path
            d="M11.2 8.7c2.4-1.2 6.6-1.3 9 0 1.7.9 2.6 2.2 2.6 3.7v6.2c0 3.4-3.1 6.1-6.8 6.1h-0.8c-3.7 0-6.8-2.7-6.8-6.1v-6.2c0-1.5 0.9-2.8 2.6-3.7Z"
            fill="white"
            opacity="0.17"
          />
          {/* Insight spark */}
          <path
            d="M20.8 13.2c-1.4-1.4-3.6-1.5-5.2 0-1.6 1.5-1.6 4 0 5.5 1.6 1.5 3.8 1.4 5.2 0 1.4-1.4 1.6-3.6 0.4-5.2l1.9-1.9c0.4-0.4 0.4-1 0-1.4s-1-0.4-1.4 0l-1.9 1.9c-0.3-0.3-0.7-0.6-1-0.8"
            fill={`url(#${g2})`}
            opacity="0.95"
          />
          {/* tiny dot */}
          <circle cx="22.6" cy="19.9" r="1.2" fill="#e6fffb" opacity="0.95" />
        </svg>

        {!markOnly ? (
          <div className="flex items-baseline gap-[1px]">
            <span className="text-[18px] font-semibold tracking-[-0.02em] text-white">
              Bill
            </span>
            <span className="text-[18px] font-medium tracking-[-0.02em] text-white/80">
              Wise
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

