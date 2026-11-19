/**
 * Where the ID is printed on a DS1990A and the order to type it in: CRC (top
 * left), serial number (middle) and family code (top right). It is the same
 * order the reader sends, so the typed ID matches a read one.
 *
 * Redrawn from the old app's iButton.png as SVG so it follows the theme.
 */

/** Maxim's example key, as printed in the datasheet. */
const EXAMPLE = { crc: '89', serial: '000000FBC52B', family: '01' }

/** x positions of the result line: 16 mono characters, 9 units each. */
const RESULT_X = 38
const CHAR_WIDTH = 9
const resultCenter = (firstChar: number, length: number): number =>
  RESULT_X + (firstChar + length / 2) * CHAR_WIDTH

const CRC_X = resultCenter(0, 2)
const SERIAL_X = resultCenter(2, 12)
const FAMILY_X = resultCenter(14, 2)

export function IdLocationDiagram(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 220 262"
      className="mx-auto w-full max-w-[220px] text-foreground"
      role="img"
      aria-labelledby="id-diagram-title"
    >
      <title id="id-diagram-title">
        {`El ID está grabado en la llave: ${EXAMPLE.crc} arriba a la izquierda, ` +
          `${EXAMPLE.serial} en el centro y ${EXAMPLE.family} arriba a la derecha. ` +
          `Se escribe en ese orden: ${EXAMPLE.crc}${EXAMPLE.serial}${EXAMPLE.family}.`}
      </title>
      <defs>
        <marker
          id="id-diagram-arrow"
          viewBox="0 0 8 8"
          refX="4"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M0 0 L8 4 L0 8 Z" className="fill-muted-foreground" />
        </marker>
      </defs>

      {/* The key's steel can, seen from above. */}
      <circle cx="110" cy="92" r="80" className="fill-card stroke-current" strokeWidth="2" />
      <circle
        cx="110"
        cy="92"
        r="72"
        className="fill-none stroke-muted-foreground/40"
        strokeWidth="1"
      />
      <text
        x="110"
        y="44"
        textAnchor="middle"
        className="fill-muted-foreground font-sans"
        fontSize="11"
      >
        iButton
      </text>
      <circle cx="110" cy="64" r="10" className="fill-none stroke-muted-foreground" />
      <text
        x="110"
        y="68.5"
        textAnchor="middle"
        className="fill-muted-foreground font-sans"
        fontSize="12"
        fontWeight="600"
      >
        i
      </text>

      {/* The three printed fields. */}
      <g className="font-mono" fontSize="12">
        <rect x="52" y="84" width="26" height="17" rx="2" className="fill-none stroke-current" />
        <text x="65" y="96.5" textAnchor="middle" className="fill-current">
          {EXAMPLE.crc}
        </text>
        <rect x="142" y="84" width="26" height="17" rx="2" className="fill-none stroke-current" />
        <text x="155" y="96.5" textAnchor="middle" className="fill-current">
          {EXAMPLE.family}
        </text>
        <rect x="52" y="105" width="116" height="20" rx="2" className="fill-none stroke-current" />
        <text x="110" y="119" textAnchor="middle" className="fill-current" fontSize="13">
          {EXAMPLE.serial}
        </text>
      </g>
      {/* Leaders from each field to its place in the typed ID. */}
      <g className="fill-none stroke-muted-foreground" strokeWidth="1.25">
        <path d={`M52 92.5 H20 V196 H${CRC_X} V210`} markerEnd="url(#id-diagram-arrow)" />
        <path d={`M168 92.5 H200 V196 H${FAMILY_X} V210`} markerEnd="url(#id-diagram-arrow)" />
        <path d={`M${SERIAL_X} 125 V210`} markerEnd="url(#id-diagram-arrow)" />
      </g>
      {/* After the leaders: its halo in the card color hides the line behind it. */}
      <text
        x="110"
        y="146"
        textAnchor="middle"
        className="fill-muted-foreground stroke-card font-mono"
        fontSize="9"
        strokeWidth="5"
        paintOrder="stroke"
      >
        DS1990A
      </text>

      {/* The ID as it is typed. */}
      <text x={RESULT_X} y="231" className="fill-current font-mono font-semibold" fontSize="15">
        {EXAMPLE.crc}
        {EXAMPLE.serial}
        {EXAMPLE.family}
      </text>
      <g className="fill-muted-foreground font-sans" fontSize="9" textAnchor="middle">
        <text x={CRC_X} y="247">
          CRC
        </text>
        <text x={SERIAL_X} y="247">
          Número de serie
        </text>
        <text x={FAMILY_X} y="247">
          Familia
        </text>
      </g>
    </svg>
  )
}
