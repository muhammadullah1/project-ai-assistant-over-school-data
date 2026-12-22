import React from 'react';

function Tree({ x, y, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 0V-48" stroke="#536bb1" strokeWidth="3" />
      <path d="M0-10C-32-9-14-78 0-77C14-75 32-9 0-10" fill="#86a9f4" />
      <path
        d="M0-10V-57M0-25l-9-11M0-38l7-9"
        fill="none"
        stroke="#4267bd"
        strokeWidth="1.5"
      />
    </g>
  );
}

export function Campus() {
  return (
    <svg aria-hidden="true" className="campus" viewBox="0 0 380 172">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#e5edff" />
          <stop offset="1" stopColor="#f9fbff" />
        </linearGradient>
        <pattern
          id="windows"
          width="18"
          height="27"
          patternUnits="userSpaceOnUse"
          x="5"
          y="3"
        >
          <path d="M2 22V10a4 4 0 018 0v12" fill="#7296e5" />
          <path d="M6 6v16M2 12h8" stroke="#dbe8ff" />
        </pattern>
      </defs>
      <path
        d="M18 150Q22 87 98 89C161-25 299 10 313 79Q367 86 367 150Z"
        fill="url(#sky)"
      />
      <circle cx="275" cy="48" r="21" fill="#ffd490" />
      <g fill="none" stroke="#83a2e5" strokeWidth="1.4" strokeLinecap="round">
        <path d="M46 58q5-2 9 5q1-8 8-8m7-18q5-1 9 5q1-7 8-8m28 11q3 0 6 4q1-5 5-5M309 80h32m-20-7h27M36 84h34m-17-6h30" />
      </g>
      <Tree x={64} y={151} scale={0.75} />
      <Tree x={318} y={151} scale={0.94} />
      <path d="M81 87l14-21h190l17 21" fill="#6086df" />
      <path d="M85 87h212v62H85Z" fill="#dce9ff" stroke="#668add" />
      <path d="M88 88h206v55H88Z" fill="url(#windows)" />
      <path
        d="M82 87h217M87 111h210M79 146h223"
        stroke="#5278d3"
        strokeWidth="3"
      />
      <path
        d="M157 146V60L191 39l34 21v86"
        fill="#f9fbff"
        stroke="#4e77d5"
        strokeWidth="2"
      />
      <path d="M190 42V9" stroke="#4163b5" strokeWidth="2" />
      <path d="M191 10q9-5 23 2v14q-12-6-23-2" fill="#315be3" />
      <path d="M149 64l42-27 42 27-4 5-38-23-39 23" fill="#294dc2" />
      <circle
        cx="191"
        cy="65"
        r="10"
        fill="#fff"
        stroke="#6086df"
        strokeWidth="2"
      />
      <path d="M191 58v7l5 2" fill="none" stroke="#385bbf" strokeWidth="2" />
      <path d="M153 83h76M154 142h74" stroke="#6086df" strokeWidth="4" />
      {[161, 174, 203, 216].map((x) => (
        <path key={x} d={`M${x} 86v54`} stroke="#94b0eb" strokeWidth="6" />
      ))}
      <path d="M181 141v-27a10 10 0 0120 0v27" fill="#4365c9" />
      <path d="M191 106v34m-9-25h18" stroke="#afc7ff" />
      <path d="M151 145h80v4h-80" fill="#98b7f5" />
      <Tree x={92} y={151} scale={0.55} />
      <Tree x={288} y={151} scale={0.65} />
      <path
        d="M20 151H362m-311 6h72m114 4h67m-119-4h21"
        fill="none"
        stroke="#9eb7ed"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
