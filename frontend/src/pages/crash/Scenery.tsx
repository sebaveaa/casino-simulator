import { memo, useId } from "react";

function Islands() {
  return (
    <>
      <path
        fill="var(--far)"
        d="M0 269L120 222L190 250L250 230L413 272L545 238L591 256L780 212L880 263L1000 220V300H0Z"
      />
      <path
        fill="var(--mid)"
        d="M0 215L69 236L103 226L178 260L260 275L390 280L480 246L515 267L688 273L797 242L877 261L1000 207V305H0Z"
      />
      <path fill="var(--water)" d="M0 277H1000V360H0Z" />
      <path
        stroke="var(--light)"
        strokeWidth="3"
        d="M0 277H1000M146 312h72m-40 20h100m345-37h190m-31 7h68m-140 13h87m-62 19h140m-98 9h124M314 290h126m-52 34h91"
      />
      <path
        fill="var(--near)"
        d="M0 251Q65 243 90 281Q194 271 308 356L330 360H0ZM1000 230Q949 239 911 277Q833 271 807 308L725 329L680 360H1000Z"
      />
      <g transform="translate(903 192)">
        <path d="M-22 101L-10 14H11L24 99Z" fill="#ffefce" />
        <path d="M-18 74L-16 53H17L21 74ZM-12 30V8H12V30Z" fill="#eb483e" />
        <path d="M-18 17H18V23H-18ZM-18 0L0 -14L18 0Z" fill="#192947" />
        <path d="M-9 2H9V15H-9Z" fill="#fff6a1" />
      </g>
      <path
        fill="var(--front)"
        d="M0 278L88 304L114 301L182 320L242 360H0ZM1000 261L961 259L930 285L884 280L810 333L749 360H1000Z"
      />
      <path d="M480 264l8-22v22Zm11 0v-33l14 33Zm-14 3h31l-8 5h-16Z" fill="#fff5e6" />
    </>
  );
}

function Canyon() {
  return (
    <>
      <path
        fill="var(--far)"
        d="M0 245L108 190L204 253L347 197L382 215L443 194L516 245L695 185L743 214L811 205L1000 148V360H0Z"
      />
      <path
        fill="var(--mid)"
        d="M0 260L147 224L240 259L299 250L369 231L391 202L405 142H464L480 168L492 218L535 244L699 203L800 237L849 192L860 141L896 141L905 97L1000 92V330H0Z"
      />
      <path
        fill="var(--near)"
        d="M405 142h59l16 26 12 50 43 26-69-9-14-26-10-58h-39ZM892 186l21-78 38-4 17 90 32 33v57l-108-59-69 31ZM0 92l72 8 12 54 36 16 24 54 104 44 89-12 108 18 177-40 131 46 170-25 77 4v76H0Z"
      />
      <path
        fill="var(--front)"
        d="M0 196L95 235L164 263L253 273L319 291L412 271L447 286L700 262L785 280L898 234L960 226L1000 186V350H0Z"
      />
      <g fill="none" stroke="var(--front)" strokeWidth="13" strokeLinecap="round">
        {[
          [62, 163, 1.25],
          [327, 216, 0.75],
          [526, 215, 0.8],
          [848, 197, 0.9],
          [961, 136, 1.3],
        ].map(([x, y, s]) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${s})`}
            d="M0 0V96M0 44Q-26 44 -26 32V16M0 65Q23 65 23 54V34"
          />
        ))}
      </g>
      <path d="M0 301H1000V360H0Z" fill="var(--road)" />
      <path d="M0 310H1000M0 354H1000" stroke="var(--front)" strokeWidth="8" />
      <g className="gravel" fill="var(--front)">
        {Array.from({ length: 13 }, (_, i) => i * 92).map((x) => (
          <path
            key={x}
            transform={`translate(${x} 0)`}
            d="M0 338h42l-10 5H-9Zm38-15h15l-4 4H30Zm30 9h7l-4 3h-8Z"
          />
        ))}
      </g>
    </>
  );
}

export const Scenery = memo(function Scenery({ plane }: { plane: boolean }) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 1000 360"
      preserveAspectRatio="none"
      className="crash-scenery"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-skyprint`} x2="0" y2="1">
          <stop stopColor="var(--zenith)" />
          <stop offset=".8" stopColor="var(--horizon)" />
        </linearGradient>
        <pattern id={`${id}-dots`} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="var(--front)" />
        </pattern>
        <path
          id={`${id}-bank`}
          d="M0 44Q1 29 34 28Q43 5 63 15Q107 -22 137 26Q171 13 178 36L225 44Z"
        />
      </defs>
      <path fill={`url(#${id}-skyprint)`} d="M0 0H1000V360H0Z" />
      <path fill={`url(#${id}-dots)`} opacity=".18" d="M0 0H1000L0 155ZM0 167L1000 114V360H0Z" />
      <g className="cloudline" fill="var(--cloud)">
        <use href={`#${id}-bank`} x="-65" y="60" />
        <use href={`#${id}-bank`} x="432" y="38" />
        <use href={`#${id}-bank`} x="845" y="36" />
        <use href={`#${id}-bank`} x="268" y="132" />
        <use href={`#${id}-bank`} x="625" y="122" />
        <path d="M386 97h125v4H352ZM42 119h158v4H0ZM927 85H770l-33 4h150ZM490 158h110l12-5H462Z" />
      </g>
      <g className="stars" fill="var(--light)">
        {Array.from({ length: 32 }, (_, i) => i + 1).map((i) => (
          <path
            key={i}
            transform={`translate(${(i * 71) % 999} ${(i * 31) % 193}) scale(${i % 5 === 0 ? 1 : 0.36})`}
            d="M0-8L2-2L8 0L2 2L0 8L-2 2L-8 0L-2-2Z"
          />
        ))}
      </g>
      {plane ? <Islands /> : <Canyon />}
      <path fill={`url(#${id}-dots)`} opacity=".26" d="M0 265L350 350L1000 200V360H0Z" />
    </svg>
  );
});
