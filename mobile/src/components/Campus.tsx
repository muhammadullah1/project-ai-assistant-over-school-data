import Svg, {
  Path,
  G,
  Defs,
  Pattern,
  LinearGradient,
  Stop,
  Circle,
} from "react-native-svg";

function Tree({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M0 0V-48" stroke="#536bb1" strokeWidth="3" />
      <Path d="M0-10C-32-9-14-78 0-77C14-75 32-9 0-10" fill="#86a9f4" />
      <Path
        d="M0-10V-57M0-25l-9-11M0-38l7-9"
        fill="none"
        stroke="#4267bd"
        strokeWidth="1.5"
      />
    </G>
  );
}

export function Campus() {
  return (
    <Svg width="100%" height={134} viewBox="0 0 380 172">
      <Defs>
        <LinearGradient id="sky" x2="0" y2="1">
          <Stop offset="0" stopColor="#e5edff" />
          <Stop offset="1" stopColor="#f9fbff" />
        </LinearGradient>
        <Pattern
          id="windows"
          width="18"
          height="27"
          patternUnits="userSpaceOnUse"
          x="5"
          y="3"
        >
          <Path d="M2 22V10a4 4 0 018 0v12" fill="#7296e5" />
          <Path d="M6 6v16M2 12h8" stroke="#dbe8ff" />
        </Pattern>
      </Defs>
      <Path
        d="M18 150Q22 87 98 89C161-25 299 10 313 79Q367 86 367 150Z"
        fill="url(#sky)"
      />
      <Circle cx="275" cy="48" r="21" fill="#ffd490" />
      <G fill="none" stroke="#83a2e5" strokeWidth="1.4" strokeLinecap="round">
        <Path d="M46 58q5-2 9 5q1-8 8-8m7-18q5-1 9 5q1-7 8-8m28 11q3 0 6 4q1-5 5-5M309 80h32m-20-7h27M36 84h34m-17-6h30" />
      </G>
      <Tree x={64} y={151} scale={0.75} />
      <Tree x={318} y={151} scale={0.94} />
      <Path d="M81 87l14-21h190l17 21" fill="#6086df" />
      <Path d="M85 87h212v62H85Z" fill="#dce9ff" stroke="#668add" />
      <Path d="M88 88h206v55H88Z" fill="url(#windows)" />
      <Path
        d="M82 87h217M87 111h210M79 146h223"
        stroke="#5278d3"
        strokeWidth="3"
      />
      <Path
        d="M157 146V60L191 39l34 21v86"
        fill="#f9fbff"
        stroke="#4e77d5"
        strokeWidth="2"
      />
      <Path d="M190 42V9" stroke="#4163b5" strokeWidth="2" />
      <Path d="M191 10q9-5 23 2v14q-12-6-23-2" fill="#315be3" />
      <Path d="M149 64l42-27 42 27-4 5-38-23-39 23" fill="#294dc2" />
      <Circle
        cx="191"
        cy="65"
        r="10"
        fill="#fff"
        stroke="#6086df"
        strokeWidth="2"
      />
      <Path d="M191 58v7l5 2" fill="none" stroke="#385bbf" strokeWidth="2" />
      <Path d="M153 83h76M154 142h74" stroke="#6086df" strokeWidth="4" />
      {[161, 174, 203, 216].map((x) => (
        <Path key={x} d={`M${x} 86v54`} stroke="#94b0eb" strokeWidth="6" />
      ))}
      <Path d="M181 141v-27a10 10 0 0120 0v27" fill="#4365c9" />
      <Path d="M191 106v34m-9-25h18" stroke="#afc7ff" />
      <Path d="M151 145h80v4h-80" fill="#98b7f5" />
      <Tree x={92} y={151} scale={0.55} />
      <Tree x={288} y={151} scale={0.65} />
      <Path
        d="M20 151H362m-311 6h72m114 4h67m-119-4h21"
        fill="none"
        stroke="#9eb7ed"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}
