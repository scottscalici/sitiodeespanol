// What grows and lives along the mountain, each drawn standing on its own
// (0, 0) so it can be planted anywhere.

export const Palm = () => (
  <g>
    <path d="M-4 0C-2-26 3-50 1-78l7-1C11-50 7-26 6 0Z" fill="#6b4a2b" />
    <path d="M-2-14l7-2M-1-30l8-2M1-46l8-2M2-62l7-2" stroke="#4d3420" strokeWidth="2" />
    <g fill="#1f8a4c">
      <path d="M4-78C-14-98-38-94-48-72-32-82-16-82 4-74Z" />
      <path d="M4-78C22-98 46-94 56-72 40-82 24-82 4-74Z" />
    </g>
    <g fill="#2fae62">
      <path d="M4-78C-10-90-34-78-36-54-26-68-12-74 5-73Z" />
      <path d="M4-78C18-90 42-78 44-54 34-68 20-74 3-73Z" />
      <path d="M4-76C-4-100-20-112-34-108-18-100-8-90 2-74Z" />
      <path d="M4-76C12-100 28-112 42-108 26-100 16-90 6-74Z" />
    </g>
    <circle cx="1" cy="-72" r="4" fill="#7a4a21" />
    <circle cx="9" cy="-71" r="4" fill="#8d5829" />
  </g>
);

export const Kapok = () => (
  <g>
    <path d="M-12 0C-5-10-5-34-5-52H6C6-34 6-10 14 0Z" fill="#7b6248" />
    <path d="M1 0V-52H6C6-34 6-10 14 0Z" fill="#5f4a35" />
    <ellipse cx="-16" cy="-62" rx="26" ry="17" fill="#17693f" />
    <ellipse cx="20" cy="-64" rx="27" ry="18" fill="#17693f" />
    <ellipse cx="0" cy="-78" rx="32" ry="20" fill="#218350" />
    <ellipse cx="-9" cy="-84" rx="19" ry="11" fill="#34a566" />
  </g>
);

export const Fern = () => (
  <g fill="none" strokeLinecap="round" strokeWidth="5">
    <path d="M0 0C-4-14-16-22-30-20M0 0C-2-18-8-30-18-36M0 0C0-18 2-30 2-40M0 0C3-18 10-30 20-35M0 0C5-13 18-21 32-18" stroke="#176b3d" />
    <path d="M0 0C-2-14-10-20-20-20M0 0C2-16 8-24 16-26" stroke="#3bb36c" strokeWidth="3" />
  </g>
);

export const Orchid = () => (
  <g>
    <path d="M0 0C-1-12 3-20 1-30M0 0C6-4 12-6 18-4" stroke="#1d7a45" strokeWidth="3" fill="none" strokeLinecap="round" />
    <g fill="#e879c0"><circle cx="-5" cy="-34" r="6" /><circle cx="7" cy="-34" r="6" /><circle cx="1" cy="-41" r="6" /><circle cx="1" cy="-28" r="5" /></g>
    <circle cx="1" cy="-34" r="3.5" fill="#fde047" />
  </g>
);

export const Frailejon = () => (
  <g>
    <path d="M-7 0L-6-34H7L8 0Z" fill="#7a6040" />
    <path d="M-7-4H8M-7-12H8M-6-20H7M-6-28H7" stroke="#5b4630" strokeWidth="2.5" />
    <g fill="#8fae7c">
      <path d="M0-34L-32-34-10-42Z" /><path d="M0-34L32-34 10-42Z" /><path d="M0-34L-27-52-4-46Z" /><path d="M0-34L27-52 4-46Z" />
    </g>
    <g fill="#b9d1a0"><path d="M0-34L-13-64 3-48Z" /><path d="M0-34L13-64-3-48Z" /><path d="M-5-38L0-68 5-38Z" /></g>
    <circle cx="-14" cy="-68" r="4.5" fill="#facc15" /><circle cx="14" cy="-67" r="4.5" fill="#facc15" /><circle cx="0" cy="-73" r="4.5" fill="#fde047" />
  </g>
);

export const Ichu = () => (
  <g fill="none" strokeLinecap="round" strokeWidth="3">
    <path d="M0 0L-14-20M0 0L-7-27M0 0L1-30M0 0L9-26M0 0L16-18" stroke="#c9a94c" />
    <path d="M0 0L-4-22M0 0L5-24" stroke="#ead27f" />
  </g>
);

export const Rocks = () => (
  <g>
    <path d="M-30 0L-24-20-8-28 6-16 10 0Z" fill="#8a8f9e" /><path d="M-8-28L6-16 10 0H-6Z" fill="#666b7c" />
    <path d="M4 0L9-13 20-17 30-8 33 0Z" fill="#9aa0ae" /><path d="M20-17L30-8 33 0H20Z" fill="#747a8b" />
  </g>
);

export const SnowRocks = () => (
  <g>
    <Rocks />
    <path d="M-26-14L-24-20-8-28 4-18-4-15-10-19-17-12Z" fill="#fff" /><path d="M8-10L9-13 20-17 28-10 21-9 16-12Z" fill="#fff" />
  </g>
);

export const StoneHouse = () => (
  <g>
    <path d="M-34 0V-34H34V0Z" fill="#a39a8a" />
    <path d="M-34-11H34M-34-23H34M-22 0V-11M-4 0V-11M20 0V-11M-28-11V-23M8-11V-23M26-11V-23M-20-23V-34M4-23V-34M20-23V-34" stroke="#7d7567" strokeWidth="2" />
    <path d="M-7 0L-5-22H5L7 0Z" fill="#3f3a34" />
    <path d="M-42-32L-30-60H30L42-32Z" fill="#c69a4a" /><path d="M8-60H30L42-32H14Z" fill="#a67c36" />
  </g>
);

export const Llama = ({ blanket = '#e11d48' }) => (
  <g>
    <path d="M-19-22V0h7V-20ZM-9-22V0h6V-20ZM9-22V0h6V-20ZM17-22V0h7V-22Z" fill="#d9c7a8" />
    <path d="M-24-28C-26-42-12-46 4-44 12-44 15-48 17-58L20-76C21-84 32-84 34-77L41-73C43-70 41-66 36-66L31-65C30-50 30-34 24-24 14-16-18-16-24-28Z" fill="#f7ecd7" />
    <path d="M21-79L19-91 26-82ZM28-81L31-92 33-79Z" fill="#e6d3b1" />
    <circle cx="32" cy="-73" r="1.8" fill="#2b2118" />
    <path d="M-24-36C-31-36-32-28-28-24-27-30-25-32-23-32Z" fill="#fffaf0" />
    <path d="M-13-44.500C-5-46 2-45 8-44.500L9-25C2-22-7-22-14-24Z" fill={blanket} />
    <path d="M-13-38L8-38.500M-13.500-30L8.500-30.500" stroke="#fde047" strokeWidth="2.500" />
    <path d="M18-61L31-59" stroke={blanket} strokeWidth="4" />
  </g>
);

export const Condor = () => (
  <svg viewBox="-60 -26 120 52" width="100%" height="100%">
    <path d="M0 2C-14-12-34-18-58-12L-52-7-56-4-48-1-51 3-41 3C-28 3-14 8 0 10 14 8 28 3 41 3L51 3 48-1 56-4 52-7 58-12C34-18 14-12 0 2Z" fill="#1f2430" />
    <path d="M-44-9C-30-11-16-6-6 3M44-9C30-11 16-6 6 3" stroke="#e8ebf2" strokeWidth="3.500" fill="none" />
    <path d="M-5 6L0 22 5 6Z" fill="#1f2430" /><path d="M-4 0H4L3 5H-3Z" fill="#fff" /><circle cx="0" cy="-3" r="3.500" fill="#c2645a" />
  </svg>
);

export const Cloud = () => (
  <svg viewBox="0 0 300 100" width="100%" height="100%">
    <path d="M30 84C2 84 4 52 34 54 36 24 84 14 104 38 124 4 190 8 200 42 228 28 262 42 258 62 292 62 290 84 262 84Z" fill="#fff" />
  </svg>
);

export const Flag = () => (
  <g>
    <path d="M0 0V-74" stroke="#5b4630" strokeWidth="5" strokeLinecap="round" />
    <path className="mtn-flag" d="M2-72C16-80 26-64 44-72V-44C26-36 16-52 2-44Z" fill="#f43f5e" />
  </g>
);
