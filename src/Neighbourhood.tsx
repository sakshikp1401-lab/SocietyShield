// A single architectural illustration shared by the public and signed-in home screens.
export function Neighbourhood() {
  return (
    <svg
      aria-hidden="true"
      className="skyline"
      viewBox="0 0 640 436"
      fill="none"
    >
      <defs>
        <linearGradient id="ssSky" x2="0" y2="1">
          <stop stopColor="#93dcd6" />
          <stop offset="1" stopColor="#e1f7ee" />
        </linearGradient>
        <linearGradient id="ssShade" x2="0" y2="1">
          <stop stopColor="#126578" />
          <stop offset="1" stopColor="#082b48" />
        </linearGradient>
        <g id="ssBalcony">
          <path fill="#205267" d="M0 0h64v30H0z" />
          <path fill="#0d344b" d="M3 3h27v26H3z" />
          <path fill="#8ec6c3" d="M33 3h28v26H33z" />
          <path fill="#b3dcd1" d="M35 3h19L35 25z" />
          <path
            stroke="#d6ede7"
            d="M-1 17h66M0 17v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12"
          />
          <path d="M-4 27h72v6H-4z" fill="#fff6e2" />
        </g>
        <g id="ssTree">
          <path d="M0 0v-72" stroke="#0a3445" strokeWidth="5" />
          <ellipse cy="-64" rx="24" ry="48" fill="#007c76" />
          <path d="M0-112c-34 0-32 96 0 96z" fill="#07556a" />
          <path
            d="M0-7v-72m0 23 12-12M0-43l-12-15"
            stroke="#092f48"
            strokeWidth="3"
          />
        </g>
      </defs>
      <circle cx="346" cy="253" r="224" fill="url(#ssSky)" />
      <circle cx="473" cy="116" r="63" fill="#ffd495" />
      <path
        d="M72 157h83m253-85h110m-30 9h67M43 166h54"
        stroke="#fffdf4"
        strokeWidth="5"
        strokeLinecap="round"
        opacity=".87"
      />
      <path
        d="M147 79q12-3 17 7 4-13 17-14m-63 35q11-2 15 6 3-9 13-11m372 65q11-5 14 4 4-11 14-11"
        stroke="#215368"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {[
        [50, 226, 3],
        [416, 173, 5],
        [536, 210, 3],
        [588, 270, 2],
      ].map(([x, y, n]) => (
        <g key={x} transform={"translate(" + x + " " + y + ")"}>
          <rect width="82" height="180" fill="#91c9c8" />
          {Array.from({ length: n }, (_, i) => (
            <path
              key={i}
              d={"M9 " + (i * 30 + 13) + "h65"}
              stroke="#6fb4ba"
              strokeWidth="14"
              strokeDasharray="10 7"
            />
          ))}
        </g>
      ))}
      {[
        [434, 202, 4, 0.9],
        [78, 179, 5, 0.85],
        [224, 63, 7, 1.08],
      ].map(([x, y, n, s], i) => (
        <g
          key={x}
          transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
        >
          <path d="M15 0v-15h45V0m54 0v-8h29v8" fill="#21677a" />
          <rect
            width="150"
            height={n * 38 + 46}
            fill={i === 1 ? "#89d8c8" : "#f5e6cd"}
          />
          <path
            d={"M150 0h50v" + (n * 38 + 46) + "h-50z"}
            fill="url(#ssShade)"
          />
          <path d="M-6 1h160" stroke="#fff9eb" strokeWidth="9" />
          <path d="M154 1h50" stroke="#137181" strokeWidth="9" />
          {Array.from({ length: n }, (_, row) => (
            <g key={row} transform={"translate(8 " + (row * 38 + 10) + ")"}>
              <use href="#ssBalcony" />
              <use href="#ssBalcony" x="71" />
              <path
                d="M151 2h11v21h-11zm19 0h11v21h-11z"
                fill={row % 3 === 1 ? "#ffd28f" : "#69bab6"}
              />
              {row % 2 === 0 && (
                <g transform={"translate(" + (row % 4 === 0 ? 3 : 89) + " 0)"}>
                  <circle cx="9" cy="20" r="9" fill="#178775" />
                  <circle cx="19" cy="22" r="6" fill="#68b981" />
                  <rect y="24" width="26" height="5" fill="#ef9963" />
                </g>
              )}
            </g>
          ))}
          <rect x="58" y={n * 38 + 10} width="37" height="40" fill="#16445c" />
        </g>
      ))}
      <path d="M0 415Q88 353 273 388T640 340V436H0Z" fill="#5ab6a7" />
      {[
        [85, 408, 0.94],
        [124, 408, 0.7],
        [224, 393, 1.1],
        [473, 390, 0.7],
        [537, 402, 1.14],
        [602, 410, 0.84],
      ].map(([x, y, s]) => (
        <use
          key={x}
          href="#ssTree"
          transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
        />
      ))}
      <path d="M0 431Q105 375 231 410T490 399T640 380V436H0Z" fill="#0b4658" />
      <path d="M242 436l61-48h27l40 48" fill="#e5ceac" />
      <g stroke="#082a42" strokeWidth="5" strokeLinecap="round">
        <path d="M289 391l-4 24m6-24 7 24m36-20-3 22m5-22 5 22" />
      </g>
      <path d="M282 391v-23q8-9 16 0v23" fill="#ffb464" />
      <circle cx="290" cy="358" r="7" fill="#123447" />
      <path d="M325 396l6-29h10l6 29" fill="#eb7651" />
      <circle cx="336" cy="361" r="7" fill="#123447" />
    </svg>
  );
}
