import { smooth } from "./stageMotion";

// Feet travel at road speed through stance. During recovery the toes fold and
// the heel swings back, then the leg reaches forward before the next contact.
export const STRIDE_SECONDS = 0.36;
export const ROAD_SPEED = 90 / (STRIDE_SECONDS * 0.38);
const tau = Math.PI * 2;

function Leg({
  back,
  fold,
  cycle,
  bob,
  running,
}: {
  back: boolean;
  fold: number;
  cycle: number;
  bob: number;
  running: boolean;
}) {
  const hipX = back ? 177 : 156;
  const hipY = 140 + bob + 46 * fold;
  const t = (cycle + (back ? 0.5 : 0)) % 1;
  const swing = running ? Math.max(0, (t - 0.38) / 0.62) : 0;
  const toeOff = Math.max(0, Math.min(1, (t - 0.26) / 0.12));
  const reach = (1 - Math.cos(Math.PI * swing)) / 2;
  const offset = t < 0.38 ? 52 - (90 * t) / 0.38 : -38 + 90 * reach - 24 * Math.sin(tau * swing);
  const strideX = running ? hipX + offset : hipX + (back ? 25 : -15);
  const x = strideX + ((back ? 240 : 88) - strideX) * fold;
  const strideAngle = running
    ? 32 * toeOff * (1 - reach) +
      25 * Math.sin(tau * swing) -
      7 * Math.max(0, 1 - t / 0.09) -
      7 * swing ** 6
    : 0;
  const angle = strideAngle * (1 - fold) - (back ? 8 : 18) * fold;
  const a = (angle * Math.PI) / 180;
  const y =
    209 - Math.abs(20 * Math.sin(a)) - Math.sin(Math.PI * swing) * (28 - 10 * swing) * (1 - fold);
  const ankleX = x - 10 * Math.cos(a) + 10 * Math.sin(a);
  const ankleY = y - 10 * Math.sin(a) - 10 * Math.cos(a);
  const dx = ankleX - hipX;
  const dy = ankleY - hipY;
  const distance = Math.hypot(dx, dy);
  // Equal-length links, with the knee bending toward the direction of travel.
  const bend = Math.sqrt(Math.max(0, 44 ** 2 - distance ** 2 / 4)) / distance;
  const kneeX = (hipX + dx / 2 + dy * bend) * (1 - fold) + (back ? 208 : 115) * fold;
  const kneeY = (hipY + dy / 2 - dx * bend) * (1 - fold) + 192 * fold;
  const shin = `M${kneeX} ${kneeY}L${ankleX} ${ankleY}`;
  const tilt = (Math.atan2(kneeY - hipY, kneeX - hipX) * 180) / Math.PI;
  const gold = back ? "#dc682f" : "#ffb336";
  return (
    <g className={back ? "rear-leg" : "lead-leg"}>
      <path d={shin} strokeWidth="19" />
      <path d={shin} strokeWidth="10" stroke={gold} />
      <g transform={`translate(${x} ${y}) rotate(${angle})`}>
        <path fill={gold} d="M-17-12Q-25 0-15 0H21Q21-11 8-12L-5-15" />
        <path fill="none" strokeWidth="3" d="M4-8Q10-8 11-1M-4-7Q1-6 2-1" />
      </g>
      <g transform={`translate(${hipX} ${hipY}) rotate(${tilt})`}>
        <path
          d="M-10-12C-1-21 26-18 46-10Q60 0 46 10C25 21-16 22-16 0Q-16-8-10-12Z"
          fill={back ? "#11665f" : "#31c6a0"}
        />
        {!back && <path d="M0-9Q8-12 18-9" fill="none" stroke="#96edb7" strokeWidth="4" />}
      </g>
    </g>
  );
}

export function GuacharasaurioFigure({
  face = "swift",
  time = 0,
  running = true,
  hit = -1,
}: {
  face?: "swift" | "sun";
  time?: number;
  running?: boolean;
  hit?: number;
}) {
  // The legs keep their last stride as they fold under the belly.
  const cycle = (Math.max(0, time - Math.max(0, hit)) / STRIDE_SECONDS + 0.1) % 1;
  const fold = smooth(hit / 0.21);
  const moving = running || hit >= 0;
  const bob = moving
    ? (Math.cos((cycle - 0.17) * tau * 2) * 4 - 2) * (1 - fold)
    : 2 * Math.sin(4 * time);
  return (
    <g
      className="guacha"
      data-hit={hit >= 0 || undefined}
      stroke="#19152c"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Leg back cycle={cycle} bob={bob} running={moving} fold={fold} />
      <g transform={`translate(0 ${bob})`}>
        <Torso
          face={face}
          hit={hit}
          fold={fold}
          flutter={moving ? Math.sin(tau * cycle * 2) : Math.sin(time * 3)}
        />
      </g>
      <Leg back={false} cycle={cycle} bob={bob} running={moving} fold={fold} />
    </g>
  );
}

function Torso({
  hit,
  fold,
  flutter,
  face,
}: {
  face: "swift" | "sun";
  hit: number;
  fold: number;
  flutter: number;
}) {
  const stunned = hit >= 0;
  const tail = smooth((hit - 0.07) / 0.27);
  const scarf = smooth((hit - 0.04) / 0.32);
  const settle = Math.max(0, hit - 0.2);
  const wobble = Math.sin(settle * 17) * Math.exp(-settle * 5);
  const head = smooth(hit / 0.18);
  return (
    <>
      <g
        transform={`translate(0 ${49 * fold}) rotate(${flutter * 3 * (1 - tail) - 15 * tail + 9 * wobble} 141 121)`}
        fill="#166868"
      >
        <path d="M164 145Q100 164 23 116Q11 98 34 103Q96 123 142 123Z" />
        <path d="M148 145Q50 136 16 78Q8 59 29 68Q81 101 161 114Z" fill="#249f87" />
        <path d="M154 139Q72 108 47 57Q42 43 58 49Q107 91 181 112Z" fill="#59dbab" />
        <path d="M48 82L37 97M75 66L63 80M50 109L43 127" strokeWidth="9" />
        <path
          d="M31 77l-12 -6 12 18m19 23-23-4 15 13m20-62-9-4 6 14"
          stroke="none"
          fill="#fff4c3"
        />
      </g>

      <g transform={`translate(0 ${50 * fold})`}>
        <path
          d="M93 110L107 84L132 98L147 78L167 90L186 69L204 89L222 85L213 136Z"
          fill="#ff694c"
        />
        <path
          d={`M99 112Q125 94 170 99L220 101Q246 143 211 ${168 - 14 * fold}C186 ${192 - 28 * fold} 130 ${186 - 27 * fold} 110 151L84 119Z`}
          fill="#21b597"
        />
        <path
          d={`M141 ${156 - 11 * fold}Q205 148 217 110L229 114Q234 145 204 ${171 - 18 * fold}T141 ${156 - 11 * fold}`}
          fill="#ffedb1"
          stroke="none"
        />
      </g>
      <g
        transform={`translate(0 ${65 * fold}) rotate(${flutter * 5 * (1 - scarf) - 16 * scarf + 10 * wobble} 202 95)`}
        fill="#ff4e3b"
      >
        <path d="M210 97Q172 73 122 82L78 52L111 54L101 39Q153 37 210 88Z" />
        <path d="M193 92Q174 78 140 80L110 96L134 99L124 108Q150 111 193 92Z" />
        <path d="M125 47L140 71M139 47L154 72" stroke="#ffd646" strokeWidth="6" />
      </g>
      <g transform={`translate(0 ${50 * fold}) rotate(${-7 * fold} 162 126)`}>
        <path
          d="M194 99Q119 93 84 132Q76 144 107 139Q91 159 129 149Q126 164 158 153Q183 144 194 115"
          fill="#06736b"
        />
        <path
          d="M108 126Q152 91 192 109Q179 133 150 136L155 127L125 134L136 123Z"
          stroke="none"
          fill="#5ce0a8"
        />
      </g>
      <g
        transform={`translate(${10 * head} ${94 * head - 7 * wobble}) rotate(${15 * head + 6 * wobble} 240 70)`}
      >
        <path
          d="M195 98Q178 70 190 49Q221 10 263 37Q288 54 279 81Q272 102 243 108L224 119Z"
          fill="#3dcc9d"
        />
        <path
          d="M203 74Q225 91 253 73L274 85Q268 99 242 106L226 112Z"
          fill="#ffefb9"
          stroke="none"
        />
        <path
          d="M190 60L166 35L196 40Q170 24 168 12Q193 9 210 25L205 8Q233 9 242 31Q208 26 190 60Z"
          fill="#ff6344"
        />
        <path d="M193 95Q203 109 239 107L230 124Q198 123 181 103Z" fill="#ff493d" />
        <path d="M211 109L207 116" stroke="#ffdc42" strokeWidth="8" />
        {face === "swift" ? (
          <>
            <path
              fill="#ef8532"
              d={stunned ? "M259 70Q265 98 310 72Z" : "M257 70Q266 107 306 78Z"}
            />
            {!stunned && (
              <path fill="#562039" strokeWidth="3" d="M260 69L305 72L279 84Q267 84 260 69Z" />
            )}
            <path
              fill="#ffcb36"
              d="M261 69Q267 48 285 52Q311 55 321 76Q295 69 273 73Q264 74 261 69Z"
            />
            <path d="M277 59Q285 57 293 61" stroke="#fff2a0" strokeWidth="4" fill="none" />
            <path d="M281 65l4 -1" strokeWidth="3" />
          </>
        ) : (
          <>
            <path fill="#f48c32" d="M255 70Q267 105 302 77L307 66Z" />
            {!stunned && <path fill="#572039" d="M256 69Q274 101 303 73Z" strokeWidth="3" />}
            <path
              fill="#ffbd28"
              d="M255 67C262 42 304 37 313 61Q317 70 310 79Q292 70 271 74Q257 76 255 67Z"
            />
            <path d="M273 56Q282 51 292 54" stroke="#fff1a2" strokeWidth="5" fill="none" />
            <ellipse cx="283" cy="63" rx="4" ry="3" stroke="none" fill="#19152c" />
          </>
        )}
        {face === "sun" ? (
          <circle cx="235" cy="56" r="23" fill="white" />
        ) : (
          <path d="M215 50Q226 29 254 47L264 58Q259 82 233 77Q210 73 215 50Z" fill="white" />
        )}
        {stunned ? (
          <path strokeWidth="6" d="M231 53l16 16m0-16-16 16" />
        ) : (
          <>
            <ellipse
              cx={face === "sun" ? 242 : 249}
              cy="60"
              rx="11"
              ry="14"
              fill="#19152c"
              stroke="none"
            />
            <circle cx={face === "sun" ? 239 : 245} cy="55" r="4.5" fill="white" stroke="none" />
          </>
        )}
        {face === "swift" && <path d="M213 38Q239 34 263 55" strokeWidth="8" fill="none" />}
        <path d="M209 63l-5 4m13 4-5 5" stroke="#02695d" />
      </g>
      <path
        transform={`translate(${-35 * fold} ${57 * fold})`}
        d="M220 144l15 -5 10 8m-10-7 8-5 9 6"
        fill="none"
      />
    </>
  );
}
