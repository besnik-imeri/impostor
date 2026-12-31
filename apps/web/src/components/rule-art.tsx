const ink = "#09051d";

function Spark({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill={color} d="M-1-6H1V-3H2V-1H5V1H2V3H1V6H-1V3H-2V1H-5V-1H-2V-3H-1Z" />
      <path fill="#ffffec" d="M-1-2H1V-1H2V1H1V2H-1V1H-2V-1H-1Z" />
    </g>
  );
}

function Gamepad() {
  return (
    <>
      <Spark x={14} y={12} color="#39f7ff" />
      <Spark x={86} y={32} color="#63d5ff" />
      <path fill="#2494ff" d="M8 23h3v3H8zM80 9h3v3h-3zM39 44h2v2h-2z" />
      <path fill="#8357ce" d="M46 14V8H49V6H55V5H35V2H56V3H59V8H56V9H50V14Z" />
      <path fill="#b9a1ff" d="M35 2h21v1H35zM46 8h3v1h-3zM49 6h6v1h-6z" />
      <path fill="#8174b8" d="M29 1h8v6h-8zM23 2h6v3h-6z" />
      <path fill="#e1dcff" d="M29 1h8v2h-8zM23 2h5v1h-5z" />
      <path fill={ink} d="M44 9h8v8h-8zM22 10h14v6H22zM60 10h14v6H60z" />
      <path fill="#7260b4" d="M24 10h11v3H24zM61 10h11v3H61z" />
      <path fill="#d9c9ff" d="M25 10h8v1h-8zM62 10h8v1h-8z" />
      <path
        fill={ink}
        d="M23 12H73V14H77V18H79V24H81V33H83V43H80V46H76V48H67V46H63V43H60V40H57V38H39V40H36V43H33V46H29V48H20V46H16V43H13V33H15V24H17V18H19V14H23Z"
      />
      <path
        fill="#10417a"
        d="M24 14H72V16H75V19H77V25H79V34H81V42H78V44H75V46H68V44H64V41H61V38H58V36H38V38H35V41H32V44H28V46H21V44H18V42H15V34H17V25H19V19H21V16H24Z"
      />
      <path
        fill="#009dce"
        d="M24 14H72V16H75V19H77V25H79V34H81V40H78V42H71V40H67V38H64V35H59V34H37V35H32V38H29V40H26V42H18V40H15V34H17V25H19V19H21V16H24Z"
      />
      <path
        fill="#24ebf7"
        d="M24 14H72V16H75V19H77V26H78V32H76V35H69V33H64V31H34V33H30V36H26V38H17V33H18V25H19V19H21V16H24Z"
      />
      <path
        fill="#c1ffff"
        d="M24 14H72V16H24V18H21V16H24ZM19 19h2v6h-2zM17 28h2v6h-2zM73 16h2v3h-2z"
      />
      <path fill="#58ffff" d="M37 18h16v2H37zM40 20h8v2h-8zM17 38h7v1h-7zM70 36h7v1h-7z" />
      {/* Recessed cross and raised buttons */}
      <path fill="#0487be" d="M27 17h8v2h3v3h3v8h-3v3h-3v2h-8v-2h-3v-3h-3v-8h3v-3h3z" />
      <path fill={ink} d="M28 18h6v5h5v6h-5v5h-6v-5h-5v-6h5z" />
      <path fill="#3c3666" d="M29 19h4v5h5v3h-5v5h-4v-5h-5v-3h5z" />
      <path fill="#9481c2" d="M29 19h4v1h-4zM24 24h5v1h-5zM34 24h4v1h-4z" />
      <path fill="#076397" d="M42 28h5v3h-5zM50 28h5v3h-5z" />
      <path fill="#233359" d="M42 27h5v2h-5zM50 27h5v2h-5z" />
      <path fill={ink} d="M60 23h5v2h2v5h-2v2h-5v-2h-2v-5h2zM69 18h5v2h2v5h-2v2h-5v-2h-2v-5h2z" />
      <path fill="#ffbc27" d="M60 24h5v2h1v3h-1v1h-5v-1h-1v-3h1z" />
      <path fill="#ff287d" d="M69 19h5v2h1v3h-1v1h-5v-1h-1v-3h1z" />
      <path fill="#fff5c3" d="M60 25h3v2h-3zM69 20h3v2h-3z" />
    </>
  );
}

function SecretCard() {
  return (
    <>
      <Spark x={16} y={12} color="#ff72da" />
      <Spark x={79} y={34} color="#ffaff1" />
      <path fill="#c260ed" d="M21 39h3v3h-3zM73 9h3v3h-3zM81 22h2v2h-2z" />
      <path
        fill={ink}
        d="M40 5h10v2h10v2h10v2h4v9h-2v10h-2v10h-2v9h-3v2H54v-2H44v-2H34v-2h-3V33h2V23h2V13h2V7h3z"
      />
      <path
        fill="#6522b2"
        d="M40 7h10v2h10v2h10v2h2v7h-2v10h-2v10h-2v8H55v-2H45v-2H34V33h2V23h2V13h2z"
      />
      <path
        fill="#b948ff"
        d="M42 8h8v2h10v2h10v2h2v5h-2v10h-2v10h-2v7h-2v-9h2V27h2V15h-9v-2H49v-2h-7z"
      />
      <path fill={ink} d="M31 1H59V3H62V6H64V43H62V46H59V48H31V46H28V43H26V6H28V3H31Z" />
      <path fill="#a7125f" d="M31 3H59V5H62V43H59V46H31V43H28V5H31Z" />
      <path fill="#ff46a1" d="M31 3H59V5H62V40H59V43H31V40H28V5H31Z" />
      <path fill="#ff9ace" d="M31 3h28v2H31v3h-2V5h2zM28 12h2v10h-2zM30 40h8v2h-8zM60 8h2v11h-2z" />
      <path fill="#fff4e3" d="M31 3h11v2H31zM29 6h2v4h-2zM57 40h2v2h-2z" />
      <path fill="#64134c" d="M31 7H59V39H31Z" />
      <path fill="#c12b78" d="M33 9h24v28H33z" />
      <path fill="#ed4288" d="M33 11h8v2h-2v2h-2v2h-4zM55 29h2v8h-8v-2h2v-2h2v-2h2z" />
      {/* Cutout hood and loose ribbon tails extend beyond the card border. */}
      <path
        fill={ink}
        d="M39 10H51V12H55V15H57V19H59V29H56V33H53V35H50V37H40V35H36V33H33V29H31V25H28V28H23V30H18V25H21V22H19V20H17V15H24V17H28V19H32V15H35V12H39Z"
      />
      <path fill="#211935" d="M40 12h10v2h4v3h2v11h-2v3h-3v2H39v-2h-3v-3h-2V17h2v-3h4z" />
      <path fill="#5a416f" d="M40 12h9v2h-9v2h-3v2h-2v-3h3v-2h2zM34 26h2v3h-2z" />
      <path fill={ink} d="M37 20H58V29H39V27H37Z" />
      <path fill="#ffae35" d="M39 22h18v6H41v-2h-2z" />
      <path fill="#ffda67" d="M39 22h18v4H39z" />
      <path fill={ink} d="M43 22h3v4h-3zM52 22h3v4h-3z" />
      <path
        fill="#bc1455"
        d="M31 17h27v5H31zM19 17h5v2h4v1h3v3h-8v-2h-4zM27 23h4v2h-4v2h-4v1h-3v-3h3v-2z"
      />
      <path fill="#ff285e" d="M32 17h26v3H32zM19 17h5v2h4v2h-5v-1h-4zM23 23h5v2h-5v2h-3v-2h3z" />
      <path fill="#ff8ea5" d="M34 17h14v1H34zM50 17h6v1h-6zM19 17h4v1h-4z" />
      <Spark x={62} y={6} color="#ff83bf" />
    </>
  );
}

function Conversation() {
  return (
    <>
      <Spark x={10} y={16} color="#ffb434" />
      <Spark x={80} y={10} color="#fff590" />
      <path fill="#fdaa3f" d="M13 38h3v3h-3zM42 43h3v3h-3zM87 31h2v2h-2z" />
      <path
        fill={ink}
        d="M49 16H76V18H80V22H82V38H80V41H77V43H75V50H69V48H65V46H62V44H49V42H45V39H42V21H45V18H49Z"
      />
      <path
        fill="#bd392b"
        d="M49 18H76V20H79V23H80V37H78V40H73V47H70V45H66V43H63V41H49V39H46V36H44V23H46V20H49Z"
      />
      <path
        fill="#ff7c26"
        d="M49 18H76V20H79V23H80V34H78V37H72V43H69V41H66V39H63V38H49V36H46V33H44V23H46V20H49Z"
      />
      <path fill="#ffaf2b" d="M54 19H76V21H78V31H76V33H73V35H56Z" />
      <path fill="#fff297" d="M57 18h19v2H57zM76 20h2v3h-2zM78 24h2v4h-2z" />
      <path fill="#681734" d="M64 22h6v7h-1v2h-4v-2h-1zM65 33h4v4h-4z" />
      <path
        fill={ink}
        d="M23 3H53V5H57V8H60V12H62V29H60V32H57V35H53V37H38V39H35V42H31V44H24V37H21V35H18V32H15V28H13V12H15V8H18V5H23Z"
      />
      <path
        fill="#dc7020"
        d="M23 5H53V7H56V10H58V13H60V28H58V30H55V33H52V35H37V37H34V40H30V42H26V35H22V33H19V30H17V27H15V13H17V10H19V7H23Z"
      />
      <path
        fill="#ffc725"
        d="M23 5H53V7H56V10H58V13H60V26H57V29H54V31H36V34H33V36H30V38H27V31H22V29H19V27H17V24H15V13H17V10H19V7H23Z"
      />
      <path fill="#ffea6e" d="M23 5H53V7H56V10H58V22H55V24H51V26H24V24H20V22H17V10H19V7H23Z" />
      <path
        fill="#ffffc2"
        d="M23 5h24v2H23v2h-3V7h3zM18 10h3v3h-3zM16 14h2v6h-2zM50 7h4v2h-4zM27 31h2v4h-2z"
      />
      {[24, 35, 46].map((x) => (
        <g key={x} transform={`translate(${x} 15)`}>
          <path fill="#e67625" d="M0 2h6v6H0z" />
          <path fill="#48172c" d="M0 0h6v6H0z" />
          <path fill="#873039" d="M0 0h4v2H0z" />
        </g>
      ))}
    </>
  );
}

export function RuleArt({ index }: { index: number }) {
  return (
    <svg className="rule-art" aria-hidden="true" viewBox="0 0 96 52" shapeRendering="crispEdges">
      {index === 0 ? <Gamepad /> : index === 1 ? <SecretCard /> : <Conversation />}
    </svg>
  );
}
