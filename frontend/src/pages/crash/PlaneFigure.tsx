function Rotor({ angle, fast, blur }: { angle: number; fast: boolean; blur: number }) {
  // Turn a circular rotor in its own plane, then project it toward the viewer.
  return (
    <g transform="translate(293 112) scale(.32 1)" stroke="none">
      <circle r="79" fill="#e2f7ff" opacity={blur * (fast ? 0.36 : 0.16)} />
      <circle r="76" stroke="white" strokeWidth="3" opacity={blur * 0.65} fill="none" />
      <g transform={`rotate(${angle})`}>
        {[0, 120, 240].map((turn) => (
          <g key={turn} transform={`rotate(${turn})`}>
            {fast && <path d="M0 -75A75 75 0 0 0 -64 -39L0 0Z" fill="#24305a" opacity=".25" />}
            <path
              d="M-3 0Q-24 -46 -13 -70Q-5 -84 3 -69Q16 -48 5 0Z"
              fill="#191938"
              opacity={fast ? 0.64 : 1}
            />
            <path d="M-16 -57L8 -57L6 -66L-14 -66Z" fill="#ffda4f" />
            <path
              d="M-12 -75A76 76 0 0 0 -60 -46"
              stroke="white"
              strokeWidth="4"
              fill="none"
              opacity={blur * 0.9}
            />
          </g>
        ))}
      </g>
    </g>
  );
}
export function PlaneFigure({
  angle = 13,
  fast = false,
  blur = 1,
}: {
  angle?: number;
  fast?: boolean;
  blur?: number;
}) {
  return (
    <g
      className="crash-plane"
      stroke="#181937"
      strokeWidth="5"
      strokeLinejoin="round"
      strokeLinecap="round"
      transform="rotate(-12 165 110)"
    >
      <path d="M176 93L121 20Q120 12 135 13L164 16L232 85Z" fill="#ff563d" />
      <path d="M140 43l45 3-13-13-41-4" stroke="none" fill="#fff5d6" />
      <path d="M111 100Q149 17 206 52Q221 61 227 92Z" fill="#6de3fe" />
      <path d="M127 89Q160 44 207 62Q214 68 220 85Z" fill="#2077ac" stroke="none" />
      <path d="M166 52Q180 55 191 89M201 55L219 86" fill="none" />
      <path d="M148 68l10-9M194 55l6 6" stroke="white" strokeWidth="6" />
      <path d="M72 110L41 42Q37 30 53 33L75 39L118 96Z" fill="#ff5736" />
      <path d="M52 62l40 4-10-12-35-4" fill="white" stroke="none" />
      <path
        d="M42 103L157 84Q245 69 272 87Q294 109 274 139C249 171 154 156 45 120Q30 115 42 103Z"
        fill="#ff4837"
      />
      <path
        d="M63 118Q151 130 202 127L275 114L271 139Q242 168 143 140Z"
        fill="#c82139"
        stroke="none"
      />
      <path d="M48 108L159 99L139 110L203 108L119 130L132 117Z" fill="#fff4dc" stroke="none" />
      <path d="M48 103L13 92Q3 92 8 103L35 119L86 109Z" fill="#ffcf3a" />
      <path d="M251 80Q234 104 254 150L274 141Q262 103 275 85Z" fill="#fff0ca" />
      <path
        d="M196 94l6 12 14 1-10 10 3 13-13-7-12 7 3-14-11-9 14-1Z"
        fill="#ffdc52"
        strokeWidth="3"
      />
      <path d="M178 129L72 184Q62 193 78 195L129 198L232 140Q234 131 213 132Z" fill="#ff653c" />
      <path d="M130 158L178 161L153 176L104 171Z" fill="#fff5dc" stroke="none" />
      <path d="M96 177L142 183" stroke="#ffdc31" strokeWidth="8" />
      <path d="M76 194L129 198L227 143" fill="none" />
      <ellipse cx="286" cy="110" rx="18" ry="29" fill="#80283d" />
      <Rotor angle={angle} fast={fast} blur={blur} />
      <path d="M289 99Q309 98 318 113Q309 126 289 124Q277 114 289 99Z" fill="#ffc632" />
      <path d="M219 89l14-1M95 98l28-5" stroke="#ffa783" strokeWidth="4" />
    </g>
  );
}
