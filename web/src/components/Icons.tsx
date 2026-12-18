type P = { className?: string };
const base = (className = "h-5 w-5") => ({
  className,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const IconHome = ({ className }: P) => (<svg {...base(className)}><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" /></svg>);
export const IconUser = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="8" r="4" /><path d="M4.5 21c1.2-4 4-6 7.5-6s6.3 2 7.5 6" /></svg>);
export const IconImage = ({ className }: P) => (<svg {...base(className)}><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><circle cx="9" cy="9" r="1.8" /><path d="m20.5 15-4.5-4.5L5 20.5" /></svg>);
export const IconFilm = ({ className }: P) => (<svg {...base(className)}><rect x="3" y="8" width="18" height="12.5" rx="2" /><path d="m3.5 8 3-4.5 4 1.5-3 4.5M10.5 5l4 1.5-3 4.5M14.5 6.5l4 1.5" /></svg>);
export const IconCompass = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>);
export const IconMic = ({ className }: P) => (<svg {...base(className)}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>);
export const IconSparkle = ({ className }: P) => (<svg {...base(className)}><path d="M11 3.5 12.8 9l5.7 1.8-5.7 1.8L11 18.2l-1.8-5.6-5.7-1.8L9.2 9zM18.5 3v3.5M16.8 4.8h3.5M19 16.5v3M17.5 18h3" /></svg>);
export const IconArrow = ({ className }: P) => (<svg {...base(className)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const IconArrowUp = ({ className }: P) => (<svg {...base(className)}><path d="M12 19V5M6 11l6-6 6 6" /></svg>);
export const IconCheck = ({ className }: P) => (<svg {...base(className)}><path d="M5 12.5 9.5 17 19 7.5" /></svg>);
export const IconMenu = ({ className }: P) => (<svg {...base(className)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const IconX = ({ className }: P) => (<svg {...base(className)}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const IconPlay = ({ className }: P) => (<svg {...base(className)}><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>);
export const IconDownload = ({ className }: P) => (<svg {...base(className)}><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></svg>);
export const IconTrash = ({ className }: P) => (<svg {...base(className)}><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></svg>);
export const IconUpload = ({ className }: P) => (<svg {...base(className)}><path d="M12 16V5M7 9.5l5-5 5 5M5 20h14" /></svg>);
export const IconPlus = ({ className }: P) => (<svg {...base(className)}><path d="M12 5v14M5 12h14" /></svg>);
export const IconChevron = ({ className }: P) => (<svg {...base(className)}><path d="m6 9 6 6 6-6" /></svg>);
export const IconBolt = ({ className }: P) => (<svg {...base(className)}><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" /></svg>);
export const IconLayers = ({ className }: P) => (<svg {...base(className)}><path d="m12 3.5 9 4.5-9 4.5L3 8zM3 12.5l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5" /></svg>);
export const IconWave = ({ className }: P) => (<svg {...base(className)}><path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10M21 12h0" /></svg>);

/** The credit coin used on the balance pill and price tags. */
export const Coin = ({ className = "h-5 w-5" }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden>
    <defs>
      <linearGradient id="coin-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8183f4" />
        <stop offset=".55" stopColor="#f2609e" />
        <stop offset="1" stopColor="#fdb43c" />
      </linearGradient>
    </defs>
    <circle cx="12" cy="12" r="10.5" fill="url(#coin-g)" />
    <path d="M12 6.5 13.3 10.7 17.5 12 13.3 13.3 12 17.5 10.7 13.3 6.5 12 10.7 10.7z" fill="#111" />
  </svg>
);
