import { memo, type ReactNode, useId } from "react";

function Strip({ layer, children }: { layer: string; children: ReactNode }) {
  const id = useId();
  return (
    <g className={layer}>
      <g id={id}>{children}</g>
      <use href={`#${id}`} x="1000" />
    </g>
  );
}

function HighSky({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-dusk`} x2="0" y2="1">
          <stop stopColor="#49258e" />
          <stop offset=".47" stopColor="#db5180" />
          <stop offset=".83" stopColor="#ff9854" />
          <stop offset="1" stopColor="#ffdf86" />
        </linearGradient>
        <linearGradient id={`${id}-night`} x2="0" y2="1">
          <stop stopColor="#151538" />
          <stop offset=".54" stopColor="#30266c" />
          <stop offset=".92" stopColor="#416eca" />
          <stop offset="1" stopColor="#72efed" />
        </linearGradient>
        <linearGradient id={`${id}-ocean`} x2="0" y2="1">
          <stop stopColor="#6cffff" />
          <stop offset=".12" stopColor="#15bddb" />
          <stop offset="1" stopColor="#2962ad" />
        </linearGradient>
        <clipPath id={`${id}-disc`}>
          <path d="M-10 343Q500 105 1010 343V400H-10Z" />
        </clipPath>
      </defs>
      <path className="dusk-sky" fill={`url(#${id}-dusk)`} d="M0 0H1000V360H0Z" />
      <path className="night-sky" fill={`url(#${id}-night)`} d="M0 0H1000V360H0Z" />
      <g className="summits">
        <Strip layer="ridge">
          <path
            fill="#54549b"
            d="M0 311L95 262L147 295L258 183L317 237L343 225L424 306L514 250L561 281L686 160L809 273L845 245L928 301L965 286L1000 311V385H0Z"
          />
          <path
            fill="#9388d0"
            d="M105 338L258 183L223 267L247 251L204 339ZM508 330L686 160L634 265L656 247L630 327Z"
          />
          <path
            fill="#ffefd5"
            d="M196 245L258 183L317 237L268 213L277 236L244 218L234 241L225 232ZM605 239L686 160L766 234L704 200L717 230L673 207L655 236L642 224Z"
          />
          <path
            fill="#353d83"
            d="M0 337L114 306L179 334L296 273L338 296L404 253L494 322L551 303L614 337L772 262L856 318L908 303L1000 337V390H0Z"
          />
        </Strip>
        <Strip layer="cloud-sea">
          <path
            fill="#afddfa"
            d="M0 337Q29 294 83 312Q123 249 194 313Q242 290 285 335Q337 298 398 330Q483 268 551 326Q588 308 631 328Q701 282 762 323Q802 263 888 308Q954 287 1000 337V390H0Z"
          />
          <path
            fill="#fff2dc"
            d="M0 337Q29 294 83 312Q123 249 194 313Q242 290 285 335Q235 308 178 328Q129 285 97 325Q48 308 0 337M631 328Q701 282 762 323Q802 263 888 308Q954 287 1000 337Q930 302 879 323Q810 293 769 339Q691 311 631 328"
          />
        </Strip>
      </g>
      <g className="blue-planet">
        <path
          d="M-10 343Q500 105 1010 343"
          fill="none"
          stroke="#9efbff"
          strokeWidth="32"
          opacity=".27"
        />
        <path d="M-10 343Q500 105 1010 343" fill="none" stroke="#dbffff" strokeWidth="10" />
        <g clipPath={`url(#${id}-disc)`}>
          <path fill={`url(#${id}-ocean)`} d="M0 220H1000V395H0Z" />
          <Strip layer="continents">
            <path
              fill="#45d4b0"
              d="M41 298L222 261L293 272L335 299L307 310L407 341L393 374L320 394L276 341L203 320L174 296L72 338ZM550 239L631 223L810 242L933 318L835 320L790 287L713 308L681 350L606 365L550 326L582 294L655 278L556 271Z"
            />
            <path
              fill="#d3fff6"
              d="M68 329Q225 265 396 295Q287 279 249 312L248 297ZM391 327Q507 306 618 326Q506 320 479 344L474 333ZM571 257Q696 245 860 306L763 283L767 296Q716 262 571 257"
            />
          </Strip>
        </g>
      </g>
    </>
  );
}

function Airfield() {
  return (
    <>
      <g className="coast">
        <Islands />
      </g>
      <g className="airfield" stroke="#1c2b49" strokeWidth="4" strokeLinejoin="round">
        <path
          fill="#f6dfb3"
          d="M620 310V250Q676 192 732 250V310ZM743 310V260Q788 205 833 260V310Z"
        />
        <path fill="#295177" d="M636 310V257H715V310M757 310V263H819V310" />
        <path stroke="#7ab5ca" d="M639 267H713M639 277H713M760 273H816" />
        <path
          fill="#ff5346"
          d="M615 253Q675 181 737 253L729 258Q675 201 622 258ZM737 260Q788 191 839 260L830 264Q788 210 745 265Z"
        />
        <path fill="#fffcda" d="M514 307L523 215H551L561 307Z" />
        <path fill="#ff5346" d="M520 248H554L556 269H518ZM502 186H573L567 196H508Z" />
        <path fill="#245579" d="M508 196H567L558 222H516Z" />
        <path stroke="#b8f5ff" d="M520 200L524 216M538 200V216M555 200L552 216" />
        <path d="M537 185V159M459 308V239" />
        <circle cx="537" cy="157" r="6" fill="#ff533f" />
        <path d="M458 237L398 249V259L458 257Z" fill="#ff542b" />
        <path d="M443 242V255M420 246V256" stroke="white" strokeWidth="9" />
        <path d="M0 296H1000V360H0Z" fill="#354163" />
        <path d="M0 301H1000M0 355H1000" stroke="#f5bd39" />
        <Strip layer="runway-dashes">
          <path d="M0 336H1000" strokeDasharray="58 42" strokeWidth="7" stroke="#fff7dc" />
          <path d="M0 307H1000" strokeDasharray="10 90" strokeWidth="5" stroke="#95fff7" />
        </Strip>
      </g>
    </>
  );
}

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
      <Strip layer="mesas">
        <path
          fill="var(--far)"
          d="M0 148L108 190L204 253L347 197L382 215L443 194L516 245L695 185L743 214L811 205L1000 148V360H0Z"
        />
        <path
          fill="var(--mid)"
          d="M0 92L60 93L96 222L147 224L240 259L299 250L369 231L391 202L405 142H464L480 168L492 218L535 244L699 203L800 237L849 192L860 141L896 141L905 97L1000 92V330H0Z"
        />
        <path
          fill="var(--near)"
          d="M405 142h59l16 26 12 50 43 26-69-9-14-26-10-58h-39ZM892 186l21-78 38-4 17 90 32 33v57l-108-59-69 31ZM0 92l72 8 12 54 36 16 24 54 104 44 89-12 108 18 177-40 131 46 170-25 77 4v76H0Z"
        />
      </Strip>
      <Strip layer="foothills">
        <path
          fill="#923446"
          d="M0 196L95 235L164 263L253 273L319 291L412 271L447 286L700 262L785 280L898 234L960 226L1000 196V350H0Z"
        />
      </Strip>
      <Strip layer="cacti">
        <g fill="none" stroke="var(--front)" strokeWidth="13" strokeLinecap="round">
          {[
            [62, 184, 1.25],
            [327, 238, 0.75],
            [526, 236, 0.8],
            [848, 227, 0.9],
            [940, 186, 1.3],
          ].map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <path d="M0 0V96M0 44Q-26 44 -26 32V16M0 65Q23 65 23 54V34" />
              <path d="M-3 0V70M-28 16V32M21 34V45" stroke="#cf5942" strokeWidth="3" />
              <path d="M-1-7L-9-15M1-8L6-17" stroke="#ffce59" strokeWidth="6" />
            </g>
          ))}
        </g>
        <path d="M0 298L170 288L416 295L654 281L790 294L900 287L1000 298V312H0Z" fill="#e47942" />
        <path d="M176 293l17-24 32-2 14 29Zm469-9 17-14 27 2 8 14Z" fill="#aa3b3d" />
      </Strip>
      <path d="M0 301H1000V360H0Z" fill="var(--road)" />
      <path d="M0 310H1000M0 354H1000" stroke="var(--front)" strokeWidth="8" />
      <Strip layer="gravel">
        <path
          fill="#d66537"
          d="M0 340L79 344L109 331L277 336L315 345L458 333L629 339L750 330L890 343L1000 340V350H0Z"
        />
        <path
          d="M59 315L84 331L56 351M84 331L148 326M310 350L324 331L303 315M324 331L405 334M533 315L590 340L571 350M742 350L786 322L829 315M786 322L758 315M940 350L915 334L946 315"
          fill="none"
          stroke="#853139"
          strokeWidth="4"
        />
        <path
          stroke="#ffe584"
          strokeWidth="5"
          d="M3 319H52M105 319H242M376 319H506M558 319H693M840 319H917"
        />
      </Strip>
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
      {plane && <HighSky id={id} />}
      <path fill={`url(#${id}-dots)`} opacity=".18" d="M0 0H1000L0 155ZM0 167L1000 114V360H0Z" />
      <g className="cloudline" fill="var(--cloud)">
        <g id={`${id}-clouds`}>
          <use href={`#${id}-bank`} x="-65" y="60" />
          <use href={`#${id}-bank`} x="432" y="38" />
          <use href={`#${id}-bank`} x="268" y="132" />
          <use href={`#${id}-bank`} x="625" y="122" />
          <path d="M386 97h125v4H352ZM42 119h158v4H0ZM927 85H770l-33 4h150ZM490 158h110l12-5H462Z" />
        </g>
        <use href={`#${id}-clouds`} x="1000" />
        <use href={`#${id}-clouds`} x="2000" />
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
      {plane ? <Airfield /> : <Canyon />}
      <path fill={`url(#${id}-dots)`} opacity=".26" d="M0 265L350 350L1000 200V360H0Z" />
    </svg>
  );
});
