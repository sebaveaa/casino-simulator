import "./guacharasaurio.css";

/**
 * The Guacharasaurio: a running raptor in the plumage of a guacharaca, the Colombian chachalaca.
 * From the dinosaur, the running stance, strong legs, a short beak-snout with a toothy hint and tiny
 * arms that read as small wings; from the guacharaca, olive-brown feathers, a short crest, dark bare
 * skin around the eye, the red throat wattle, chestnut wings and a long, broad, dark tail fanned out
 * with pale tips.
 *
 * One drawing for the stage (`DinoStage`) and the hub card (`MiniGameArt`), so both show the same
 * character. Its colors and outline live in `guacharasaurio.css`; each context only moves it.
 * Contract: drawn in its own 200×120 box facing right, spanning x 0–168 and y 2–100, with the feet on
 * y = 100. `guacha` is the whole figure (its pose), `guacha-run` everything that bobs while it runs,
 * `guacha-leg` (`is-back`, `is-front`) a leg from the hip down, and `guacha-tail` the tail fan, whose
 * base is its right edge.
 */
export function GuacharasaurioFigure() {
  return (
    <g className="guacha">
      <g className="guacha-run">
        {/* The tail ends in a broad fan of dark feathers with pale tips */}
        <g className="guacha-tail">
          <path
            className="guacha-tail-fan"
            d="M42 42L16 26Q4 24 6 38Q-2 45 4 52Q-1 62 16 68L42 54Z"
          />
          <path
            className="guacha-tail-tips"
            d="M16 26Q4 24 6 38Q-2 45 4 52Q-1 62 16 68L22 65Q10 60 12 52Q7 45 13 39Q13 31 24 31Z"
          />
          <path className="guacha-tail-lines" d="M36 46L7 38M36 50L5 52" />
        </g>

        {/* Far leg, in the shade of the body */}
        <g className="guacha-leg is-back">
          <path className="guacha-shin-edge" d="M85 72L78 87L92 95" />
          <path className="guacha-shin" d="M85 72L78 87L92 95" />
          <ellipse
            className="guacha-thigh"
            cx="80"
            cy="62"
            rx="10"
            ry="13"
            transform="rotate(-20 80 62)"
          />
        </g>

        {/* Short crest swept back, drawn first so the head's outline closes its base */}
        <path className="guacha-crest" d="M127 17L115 9L124 10L121 1L135 12Z" />

        {/* Open mouth, behind the jaws */}
        <path className="guacha-mouth" d="M142 27L164 25L159 34L142 30Z" />

        {/* Body, tapering tail, neck and head with the jaws */}
        <path
          className="guacha-body"
          d="M30 44C44 42 56 38 68 36C84 33 102 32 114 34C118 28 120 20 126 15C132 9 146 9 152 14L165 21Q169 25 163 27.5L144 28L158 33Q158 37 151 38C144 38 138 40 134 44C130 48 128 52 126 56C126 66 116 74 100 74C86 74 74 66 66 58C56 54 42 54 31 52Q25 48 30 44Z"
        />

        {/* Near leg: a strong feathered thigh over a bare shin and foot */}
        <g className="guacha-leg is-front">
          <path className="guacha-shin-edge" d="M104 72L96 87L110 95" />
          <path className="guacha-shin" d="M104 72L96 87L110 95" />
          <ellipse
            className="guacha-thigh"
            cx="98"
            cy="62"
            rx="12"
            ry="15"
            transform="rotate(-20 98 62)"
          />
        </g>

        {/* Tiny arm drawn as a small chestnut wing, its feather tips forward */}
        <path
          className="guacha-wing"
          d="M114 48C122 46 130 50 134 58L128 58L130 64L122 61L121 67C115 63 112 56 114 48Z"
        />

        {/* Red throat wattle, under the jaw */}
        <path className="guacha-wattle" d="M137 38C146 38 150 44 147 50C143 53 137 49 135 43Z" />

        {/* Teeth along the upper jaw, which ends in a hooked grey beak */}
        <path className="guacha-teeth" d="M148 27.6l1.8 3.4 1.8-3.6zM154 27l1.8 3.4 1.8-3.6z" />
        <path className="guacha-beak" d="M153 15L165 21Q169 25 163 27.5L156 27.7Q151 22 153 15Z" />

        {/* Dark bare skin around a bright eye */}
        <ellipse className="guacha-face" cx="140" cy="18" rx="7" ry="5.5" />
        <circle className="guacha-eye" cx="141" cy="17" r="3" />
        <circle className="guacha-pupil" cx="142" cy="17" r="1.7" />
      </g>
    </g>
  );
}
