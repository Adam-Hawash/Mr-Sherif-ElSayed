"use client";
import { useMemo, useState } from "react";
import { ArrowRight, Search, Ruler, Box, Sparkles, ChevronDown, ScrollText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
const C1 = "#10b981";
const C2 = "#f59e0b";
const CT = "#94a3b8";
const svgProps = {
  viewBox: "0 0 220 130",
  className: "w-full max-w-[280px] h-36",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg"
};
function Label({ x, y, children }) {
  return <text x={x} y={y} fill={CT} fontSize="13" fontWeight="700" textAnchor="middle" fontFamily="ui-sans-serif, system-ui">
      {children}
    </text>;
}
const DRAW = {
  square: <svg {...svgProps}>
      <rect x="65" y="28" width="78" height="78" rx="2" stroke={C1} strokeWidth="2.5" />
      <Label x={104} y={20}>a</Label>
      <Label x={156} y={72}>a</Label>
    </svg>,
  rectangle: <svg {...svgProps}>
      <rect x="30" y="38" width="160" height="58" rx="2" stroke={C1} strokeWidth="2.5" />
      <Label x={110} y={30}>l</Label>
      <Label x={203} y={72}>w</Label>
    </svg>,
  triangle: <svg {...svgProps}>
      <polygon points="35,102 185,102 110,26" stroke={C1} strokeWidth="2.5" strokeLinejoin="round" />
      <line x1="110" y1="26" x2="110" y2="102" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <rect x="110" y="94" width="8" height="8" stroke={C2} strokeWidth="1.2" />
      <Label x={110} y={118}>b</Label>
      <Label x={122} y={62}>h</Label>
      <Label x={30} y={118}>a</Label>
      <Label x={194} y={118}>c</Label>
    </svg>,
  rightTriangle: <svg {...svgProps}>
      <polygon points="55,102 175,102 55,28" stroke={C1} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="55" y="94" width="8" height="8" stroke={C2} strokeWidth="1.2" />
      <Label x={115} y={118}>a</Label>
      <Label x={42} y={68}>b</Label>
      <Label x={130} y={52}>c</Label>
    </svg>,
  equilateral: <svg {...svgProps}>
      <polygon points="45,102 175,102 110,22" stroke={C1} strokeWidth="2.5" strokeLinejoin="round" />
      <Label x={68} y={52}>a</Label>
      <Label x={152} y={52}>a</Label>
      <Label x={110} y={118}>a</Label>
    </svg>,
  parallelogram: <svg {...svgProps}>
      <polygon points="55,98 165,98 185,34 75,34" stroke={C1} strokeWidth="2.5" strokeLinejoin="round" />
      <line x1="85" y1="34" x2="85" y2="98" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <rect x="85" y="90" width="8" height="8" stroke={C2} strokeWidth="1.2" />
      <Label x={110} y={116}>b</Label>
      <Label x={76} y={68}>h</Label>
    </svg>,
  rhombus: <svg {...svgProps}>
      <polygon points="110,14 182,66 110,118 38,66" stroke={C1} strokeWidth="2.5" strokeLinejoin="round" />
      <line x1="110" y1="14" x2="110" y2="118" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <line x1="38" y1="66" x2="182" y2="66" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <Label x={120} y={44}>d₁</Label>
      <Label x={152} y={60}>d₂</Label>
      <Label x={104} y={124}>a</Label>
    </svg>,
  trapezoid: <svg {...svgProps}>
      <polygon points="55,102 185,102 160,34 75,34" stroke={C1} strokeWidth="2.5" strokeLinejoin="round" />
      <line x1="80" y1="34" x2="80" y2="102" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <rect x="80" y="94" width="8" height="8" stroke={C2} strokeWidth="1.2" />
      <Label x={120} y={120}>b₁</Label>
      <Label x={117} y={26}>b₂</Label>
      <Label x={70} y={70}>h</Label>
    </svg>,
  circle: <svg {...svgProps}>
      <circle cx="110" cy="66" r="46" stroke={C1} strokeWidth="2.5" />
      <line x1="110" y1="66" x2="156" y2="66" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <circle cx="110" cy="66" r="2.5" fill={C2} />
      <Label x={134} y={58}>r</Label>
    </svg>,
  sector: <svg {...svgProps}>
      <path d="M 110 88 L 168 88 A 58 58 0 0 0 81 31 Z" stroke={C1} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="110" cy="88" r="2.5" fill={C2} />
      <Label x={137} y={82}>r</Label>
      <Label x={124} y={102}>θ</Label>
    </svg>,
  cube: <svg {...svgProps}>
      <rect x="42" y="22" width="62" height="62" rx="2" stroke={C1} strokeWidth="2" strokeDasharray="4 3" />
      <rect x="66" y="44" width="62" height="62" rx="2" stroke={C1} strokeWidth="2.5" />
      <line x1="66" y1="44" x2="42" y2="22" stroke={C1} strokeWidth="2" />
      <line x1="128" y1="44" x2="104" y2="22" stroke={C1} strokeWidth="2" />
      <line x1="128" y1="106" x2="104" y2="84" stroke={C1} strokeWidth="2" />
      <line x1="66" y1="106" x2="42" y2="84" stroke={C1} strokeWidth="2" />
      <Label x={97} y={122}>a</Label>
      <Label x={140} y={78}>a</Label>
    </svg>,
  cuboid: <svg {...svgProps}>
      <rect x="34" y="24" width="84" height="58" rx="2" stroke={C1} strokeWidth="2" strokeDasharray="4 3" />
      <rect x="58" y="46" width="84" height="58" rx="2" stroke={C1} strokeWidth="2.5" />
      <line x1="58" y1="46" x2="34" y2="24" stroke={C1} strokeWidth="2" />
      <line x1="142" y1="46" x2="118" y2="24" stroke={C1} strokeWidth="2" />
      <line x1="142" y1="104" x2="118" y2="82" stroke={C1} strokeWidth="2" />
      <line x1="58" y1="104" x2="34" y2="82" stroke={C1} strokeWidth="2" />
      <Label x={100} y={122}>l</Label>
      <Label x={154} y={80}>w</Label>
      <Label x={42} y={40}>h</Label>
    </svg>,
  cylinder: <svg {...svgProps}>
      <ellipse cx="110" cy="34" rx="46" ry="13" stroke={C1} strokeWidth="2.5" />
      <line x1="64" y1="34" x2="64" y2="100" stroke={C1} strokeWidth="2.5" />
      <line x1="156" y1="34" x2="156" y2="100" stroke={C1} strokeWidth="2.5" />
      <ellipse cx="110" cy="100" rx="46" ry="13" stroke={C1} strokeWidth="2.5" />
      <Label x={136} y={30}>r</Label>
      <Label x={168} y={72}>h</Label>
    </svg>,
  cone: <svg {...svgProps}>
      <line x1="110" y1="18" x2="62" y2="102" stroke={C1} strokeWidth="2.5" />
      <line x1="110" y1="18" x2="158" y2="102" stroke={C1} strokeWidth="2.5" />
      <ellipse cx="110" cy="102" rx="48" ry="13" stroke={C1} strokeWidth="2.5" />
      <line x1="110" y1="18" x2="110" y2="102" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <line x1="110" y1="102" x2="158" y2="102" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <Label x={120} y={64}>h</Label>
      <Label x={136} y={116}>r</Label>
      <Label x={146} y={52}>l</Label>
    </svg>,
  sphere: <svg {...svgProps}>
      <circle cx="110" cy="66" r="48" stroke={C1} strokeWidth="2.5" />
      <ellipse cx="110" cy="66" rx="48" ry="14" stroke={C1} strokeWidth="1.5" strokeDasharray="4 3" />
      <line x1="110" y1="66" x2="158" y2="66" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <circle cx="110" cy="66" r="2.5" fill={C2} />
      <Label x={134} y={58}>r</Label>
    </svg>,
  pyramid: <svg {...svgProps}>
      <polygon points="62,104 152,104 176,84 86,84" stroke={C1} strokeWidth="2" strokeDasharray="4 3" />
      <line x1="117" y1="18" x2="62" y2="104" stroke={C1} strokeWidth="2.5" />
      <line x1="117" y1="18" x2="152" y2="104" stroke={C1} strokeWidth="2.5" />
      <line x1="117" y1="18" x2="176" y2="84" stroke={C1} strokeWidth="2" />
      <line x1="117" y1="18" x2="86" y2="84" stroke={C1} strokeWidth="2" strokeDasharray="4 3" />
      <line x1="117" y1="18" x2="117" y2="94" stroke={C2} strokeWidth="1.5" strokeDasharray="4 3" />
      <Label x={107} y={120}>a</Label>
      <Label x={126} y={60}>h</Label>
    </svg>
};
const FLAT_SHAPES = [
  {
    id: "square",
    ar: "\u0627\u0644\u0645\u0631\u0628\u0639",
    en: "Square",
    tags: "\u0645\u0631\u0628\u0639 \u0645\u0633\u0627\u062D\u0629 \u0645\u062D\u064A\u0637 \u0642\u0637\u0631 area perimeter diagonal square",
    draw: DRAW.square,
    laws: [
      { label: "Area", formula: "A = a\xB2" },
      { label: "Perimeter", formula: "P = 4a" },
      { label: "Diagonal", formula: "d = a\u221A2" }
    ],
    theorems: [
      { name: "Euclid \u2014 Equal sides & right angles", formula: "\u0643\u0644 \u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u0645\u062A\u0633\u0627\u0648\u064A\u0629 \u0648\u0643\u0644 \u0627\u0644\u0632\u0648\u0627\u064A\u0627 = 90\xB0", note: "Definition of a square (Euclid Book I)." },
      { name: "Euclid \u2014 Diagonals", formula: "d\u2081 = d\u2082 , d\u2081 \u2229 d\u2082 \u22A5 \u0648 \u064A\u0646\u0635\u0641 \u0628\u0639\u0636\u0647\u0645", note: "Diagonals are equal and bisect each other at right angles." },
      { name: "Angle sum (Euclid I.32)", formula: "Sum of angles = 4 \xD7 90\xB0 = 360\xB0" }
    ]
  },
  {
    id: "rectangle",
    ar: "\u0627\u0644\u0645\u0633\u062A\u0637\u064A\u0644",
    en: "Rectangle",
    tags: "\u0645\u0633\u062A\u0637\u064A\u0644 \u0645\u0633\u0627\u062D\u0629 \u0645\u062D\u064A\u0637 \u0642\u0637\u0631 area perimeter diagonal rectangle",
    draw: DRAW.rectangle,
    laws: [
      { label: "Area", formula: "A = l \xD7 w" },
      { label: "Perimeter", formula: "P = 2(l + w)" },
      { label: "Diagonal", formula: "d = \u221A(l\xB2 + w\xB2)" }
    ],
    theorems: [
      { name: "Euclid \u2014 Opposite sides", formula: "\u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u0627\u0644\u0645\u062A\u0642\u0627\u0628\u0644\u0629 \u0645\u062A\u0633\u0627\u0648\u064A\u0629 \u0648\u0645\u062A\u0648\u0627\u0632\u064A\u0629", note: "Euclid I.34 \u2014 parallelogram properties." },
      { name: "Euclid \u2014 Diagonals", formula: "d\u2081 = d\u2082 \u0648 \u064A\u0646\u0635\u0641 \u0628\u0639\u0636\u0647\u0645", note: "Diagonals of a rectangle are equal and bisect each other." },
      { name: "Angle sum (Euclid I.32)", formula: "Sum of angles = 360\xB0" }
    ]
  },
  {
    id: "triangle",
    ar: "\u0627\u0644\u0645\u062B\u0644\u062B",
    en: "Triangle",
    tags: "\u0645\u062B\u0644\u062B \u0645\u0633\u0627\u062D\u0629 \u0645\u062D\u064A\u0637 \u0647\u064A\u0631\u0648\u0646 area heron triangle",
    draw: DRAW.triangle,
    laws: [
      { label: "Area", formula: "A = [1/2] \xD7 b \xD7 h" },
      { label: "Heron\u2019s Formula", formula: "A = \u221A( s(s\u2212a)(s\u2212b)(s\u2212c) ) , s = [a+b+c/2]" },
      { label: "Perimeter", formula: "P = a + b + c" }
    ],
    theorems: [
      { name: "Euclid I.32 \u2014 Angle Sum", formula: "\u2220A + \u2220B + \u2220C = 180\xB0", note: "\u0645\u062C\u0645\u0648\u0639 \u0632\u0648\u0627\u064A\u0627 \u0627\u0644\u0645\u062B\u0644\u062B = 180\xB0 \u2014 \u0623\u0647\u0645 \u0646\u0638\u0631\u064A\u0629 \u0641\u064A \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646." },
      { name: "Euclid I.32 \u2014 Exterior Angle", formula: "\u2220\u0627\u0644\u062E\u0627\u0631\u062C\u064A = \u2220\u0627\u0644\u062F\u0627\u062E\u0644\u064A\u064A\u0646 \u0627\u0644\u0645\u062A\u0642\u0627\u0628\u0644\u064A\u0646", note: "The exterior angle equals the sum of the two opposite interior angles." },
      { name: "Euclid I.5 \u2014 Isosceles", formula: "\u0644\u0648 a = c \u064A\u0628\u0642\u0649 \u2220A = \u2220C", note: "Pons Asinorum: base angles of an isosceles triangle are equal." },
      { name: "Pythagoras\u2019 Theorem (Euclid I.47)", formula: "c\xB2 = a\xB2 + b\xB2  (\u0644\u0648 \u0627\u0644\u0645\u062B\u0644\u062B \u0642\u0627\u0626\u0645)", note: "\u0634\u0648\u0641 \u0643\u0627\u0631\u062A Right Triangle \u0644\u0644\u0642\u0648\u0627\u0646\u064A\u0646 \u0627\u0644\u0643\u0627\u0645\u0644\u0629." },
      { name: "Euclid VI \u2014 Similarity", formula: "k = \u0646\u0633\u0628\u0629 \u0627\u0644\u0623\u0636\u0644\u0627\u0639 = \u0646\u0633\u0628\u0629 \u0627\u0644\u0627\u0631\u062A\u0641\u0627\u0639\u0627\u062A", note: "\u0646\u0633\u0628\u0629 \u0627\u0644\u0645\u0633\u0627\u062D\u0627\u062A = k\xB2 \u2014 \u0634\u0648\u0641 Must-Know \u062A\u062D\u062A." }
    ]
  },
  {
    id: "right-triangle",
    ar: "\u0627\u0644\u0645\u062B\u0644\u062B \u0627\u0644\u0642\u0627\u0626\u0645",
    en: "Right Triangle",
    tags: "\u0642\u0627\u0626\u0645 \u0641\u064A\u062B\u0627\u063A\u0648\u0631\u0633 \u0648\u062A\u0631 pythagoras hypotenuse right triangle",
    draw: DRAW.rightTriangle,
    laws: [
      { label: "Pythagoras\u2019 Theorem", formula: "c\xB2 = a\xB2 + b\xB2  \u2192  c = \u221A(a\xB2 + b\xB2)" },
      { label: "Area", formula: "A = [1/2] \xD7 a \xD7 b" },
      { label: "Perimeter", formula: "P = a + b + c" }
    ],
    theorems: [
      { name: "Pythagoras\u2019 Theorem (Euclid I.47)", formula: "c\xB2 = a\xB2 + b\xB2", note: "\u0627\u0644\u0648\u062A\u0631 \u062A\u0627\u0646\u064A = \u0645\u062C\u0645\u0648\u0639 \u0645\u0631\u0628\u0639\u064A \u0627\u0644\u0636\u0644\u0639\u064A\u0646 \u0627\u0644\u0642\u0627\u0626\u0645\u064A\u0646 \u2014 c \u0647\u064A \u0627\u0644\u0648\u062A\u0631 (\u0623\u0637\u0648\u0644 \u0636\u0644\u0639)." },
      { name: "Converse of Pythagoras (Euclid I.48)", formula: "\u0644\u0648 c\xB2 = a\xB2 + b\xB2 \u064A\u0628\u0642\u0649 \u2220C = 90\xB0", note: "\u0627\u0644\u0639\u0643\u0633 \u0635\u062D\u064A\u062D \u2014 \u0644\u0648 \u062A\u062D\u0642\u0642 \u0627\u0644\u062A\u0633\u0627\u0648\u064A \u064A\u0628\u0642\u0649 \u0627\u0644\u0645\u062B\u0644\u062B \u0642\u0627\u0626\u0645 \u0648\u0627\u0644\u0636\u0644\u0639 \u0627\u0644\u0623\u0643\u0628\u0631 \u0647\u0648 \u0627\u0644\u0648\u062A\u0631." },
      { name: "Euclid III.31 \u2014 Semicircle", formula: "\u0627\u0644\u0632\u0627\u0648\u064A\u0629 \u0627\u0644\u0644\u064A \u0642\u0637\u0631\u0647\u0627 \u0648\u062A\u0631 = 90\xB0", note: "Angle in a semicircle is a right angle." },
      { name: "30\xB0-60\xB0-90\xB0 Ratio", formula: "1 : \u221A3 : 2", note: "\u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u0627\u0644\u0645\u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0632\u0648\u0627\u064A\u0627 \u0628\u0627\u0644\u0646\u0633\u0628\u0629 \u062F\u064A \u062F\u0627\u064A\u0645\u064B\u0627." }
    ]
  },
  {
    id: "equilateral",
    ar: "\u0627\u0644\u0645\u062B\u0644\u062B \u0627\u0644\u0645\u062A\u0633\u0627\u0648\u064A \u0627\u0644\u0623\u0636\u0644\u0627\u0639",
    en: "Equilateral Triangle",
    tags: "\u0645\u062A\u0633\u0627\u0648\u064A \u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u0645\u062B\u0644\u062B equilateral 60",
    draw: DRAW.equilateral,
    laws: [
      { label: "Area", formula: "A = [\u221A3/4] \xD7 a\xB2" },
      { label: "Height", formula: "h = [\u221A3/2] \xD7 a" },
      { label: "Perimeter", formula: "P = 3a" }
    ],
    theorems: [
      { name: "Euclid I.1 / I.5", formula: "a = b = c , \u0643\u0644 \u0627\u0644\u0632\u0648\u0627\u064A\u0627 = 60\xB0", note: "All three sides equal \u2192 all three angles equal (60\xB0 each)." },
      { name: "Pythagoras on the half", formula: "[a/2]\xB2 + h\xB2 = a\xB2", note: "\u0627\u0644\u0627\u0631\u062A\u0641\u0627\u0639 \u0628\u064A\u0646\u0635\u0641 \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u2014 \u0628\u062A\u0634\u062A\u063A\u0644 \u0628\u064A\u0647\u0627 \u0641\u064A\u062B\u0627\u063A\u0648\u0631\u0633 \u0639\u0644\u0634\u0627\u0646 \u062A\u0637\u0644\u0639 h." }
    ]
  },
  {
    id: "parallelogram",
    ar: "\u0645\u062A\u0648\u0627\u0632\u064A \u0627\u0644\u0623\u0636\u0644\u0627\u0639",
    en: "Parallelogram",
    tags: "\u0645\u062A\u0648\u0627\u0632\u064A \u0627\u0644\u0627\u0636\u0644\u0627\u0639 \u0645\u0633\u0627\u062D\u0629 parallelogram base height",
    draw: DRAW.parallelogram,
    laws: [
      { label: "Area", formula: "A = b \xD7 h" },
      { label: "Perimeter", formula: "P = 2(a + b)" }
    ],
    theorems: [
      { name: "Euclid I.34", formula: "\u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u0627\u0644\u0645\u062A\u0642\u0627\u0628\u0644\u0629 \u0645\u062A\u0633\u0627\u0648\u064A\u0629 \u0648\u0645\u062A\u0648\u0627\u0632\u064A\u0629 + \u0627\u0644\u0632\u0648\u0627\u064A\u0627 \u0627\u0644\u0645\u062A\u0642\u0627\u0628\u0644\u0629 \u0645\u062A\u0633\u0627\u0648\u064A\u0629" },
      { name: "Euclid \u2014 Diagonals", formula: "\u0627\u0644\u0642\u0637\u0631\u064A\u0646 \u0628\u064A\u0646\u0635\u0641\u0648\u0627 \u0628\u0639\u0636", note: "Diagonals bisect each other; each diagonal splits the shape into two congruent triangles." },
      { name: "Euclid I.32", formula: "Sum of angles = 360\xB0" }
    ]
  },
  {
    id: "rhombus",
    ar: "\u0627\u0644\u0645\u0639\u064A\u0646",
    en: "Rhombus",
    tags: "\u0645\u0639\u064A\u0646 \u0645\u0633\u0627\u062D\u0629 \u0642\u0637\u0631\u064A\u0646 rhombus diagonal perpendicular",
    draw: DRAW.rhombus,
    laws: [
      { label: "Area (Diagonals)", formula: "A = [1/2] \xD7 d\u2081 \xD7 d\u2082" },
      { label: "Area (Base \xD7 Height)", formula: "A = a \xD7 h" },
      { label: "Perimeter", formula: "P = 4a" }
    ],
    theorems: [
      { name: "Euclid \u2014 Rhombus properties", formula: "\u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u0627\u0644\u0623\u0631\u0628\u0639\u0629 \u0645\u062A\u0633\u0627\u0648\u064A\u0629" },
      { name: "Euclid \u2014 Diagonals", formula: "d\u2081 \u22A5 d\u2082 \u0648 \u0628\u064A\u0646\u0635\u0641\u0648\u0627 \u0628\u0639\u0636 \u0648 \u0628\u064A\u0646\u0635\u0641\u0648\u0627 \u0627\u0644\u0632\u0648\u0627\u064A\u0627", note: "Diagonals are perpendicular, bisect each other, and bisect the vertex angles." }
    ]
  },
  {
    id: "trapezoid",
    ar: "\u0634\u0628\u0647 \u0627\u0644\u0645\u0646\u062D\u0631\u0641",
    en: "Trapezium",
    tags: "\u0645\u0646\u062D\u0631\u0641 \u0634\u0628\u0647 \u0627\u0644\u0645\u0646\u062D\u0631\u0641 \u0645\u0633\u0627\u062D\u0629 trapezium trapezoid median",
    draw: DRAW.trapezoid,
    laws: [
      { label: "Area", formula: "A = [1/2] \xD7 (b\u2081 + b\u2082) \xD7 h" },
      { label: "Median (Midsegment)", formula: "m = [1/2] \xD7 (b\u2081 + b\u2082)" },
      { label: "Perimeter", formula: "P = \u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u0627\u0644\u0623\u0631\u0628\u0639\u0629" }
    ],
    theorems: [
      { name: "Euclid \u2014 Bases", formula: "b\u2081 \u2225 b\u2082", note: "\u0627\u0644\u0642\u0627\u0639\u062F\u062A\u064A\u0646 \u0627\u0644\u0645\u062A\u0648\u0627\u0632\u064A\u062A\u064A\u0646 \u0628\u0633 \u2014 \u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u0627\u0644\u062A\u0627\u0646\u064A\u0629 \u0645\u0634 \u0634\u0631\u0637 \u062A\u0643\u0648\u0646 \u0645\u062A\u0648\u0627\u0632\u064A\u0629." },
      { name: "Median Theorem", formula: "m \u2225 b\u2081 , b\u2082  \u0648 m = [1/2] \xD7 (b\u2081 + b\u2082)", note: "\u0627\u0644\u062E\u0637 \u0627\u0644\u0645\u062A\u0648\u0633\u0637 \u0645\u0648\u0627\u0632\u064A \u0644\u0644\u0642\u0627\u0639\u062F\u062A\u064A\u0646 \u0648\u0637\u0648\u0644\u0647 \u0646\u0635 \u0645\u062C\u0645\u0648\u0639\u0647\u0645." }
    ]
  },
  {
    id: "circle",
    ar: "\u0627\u0644\u062F\u0627\u0626\u0631\u0629",
    en: "Circle",
    tags: "\u062F\u0627\u0626\u0631\u0629 \u0645\u0633\u0627\u062D\u0629 \u0645\u062D\u064A\u0637 pi \u0646\u0642 circle circumference tangent chord",
    draw: DRAW.circle,
    laws: [
      { label: "Area", formula: "A = \u03C0r\xB2" },
      { label: "Circumference", formula: "C = 2\u03C0r = \u03C0d" },
      { label: "Pi (\u03C0)", formula: "\u03C0 \u2248 [22/7] \u2248 3.14" }
    ],
    theorems: [
      { name: "Euclid III.18 \u2014 Tangent", formula: "\u0627\u0644\u0645\u0645\u0627\u0633 \u22A5 \u0646\u0635\u0641 \u0627\u0644\u0642\u0637\u0631 \u0639\u0646\u062F \u0646\u0642\u0637\u0629 \u0627\u0644\u062A\u0645\u0627\u0633", note: "A tangent to a circle is perpendicular to the radius at the point of contact." },
      { name: "Euclid III.3 \u2014 Chord", formula: "\u0627\u0644\u0639\u0645\u0648\u062F\u064A \u0645\u0646 \u0627\u0644\u0645\u0631\u0643\u0632 \u0639\u0644\u0649 \u0627\u0644\u0648\u062A\u0631 \u0628\u064A\u0646\u0635\u0641\u0647", note: "Perpendicular from the centre bisects the chord." },
      { name: "Euclid III.20 \u2014 Central Angle", formula: "\u2220\u0627\u0644\u0645\u0631\u0643\u0632\u064A = 2 \xD7 \u2220\u0627\u0644\u0645\u062D\u064A\u0637\u064A", note: "Central angle = twice the inscribed angle on the same arc." },
      { name: "Euclid III.31 \u2014 Semicircle", formula: "\u0627\u0644\u0632\u0627\u0648\u064A\u0629 \u0641\u064A \u0646\u0635\u0641 \u0627\u0644\u062F\u0627\u0626\u0631\u0629 = 90\xB0" }
    ]
  },
  {
    id: "sector",
    ar: "\u0627\u0644\u0642\u0637\u0627\u0639 \u0627\u0644\u062F\u0627\u0626\u0631\u064A",
    en: "Sector",
    tags: "\u0642\u0637\u0627\u0639 \u062F\u0627\u0626\u0631\u064A \u0642\u0648\u0633 \u0632\u0627\u0648\u064A\u0629 sector arc length angle",
    draw: DRAW.sector,
    laws: [
      { label: "Area", formula: "A = [\u03B8/360] \xD7 \u03C0r\xB2" },
      { label: "Arc Length", formula: "L = [\u03B8/360] \xD7 2\u03C0r" },
      { label: "Perimeter", formula: "P = L + 2r" }
    ],
    theorems: [
      { name: "Euclid III \u2014 Proportion", formula: "[\u03B8/360] = [L/2\u03C0r] = [A/\u03C0r\xB2]", note: "\u0646\u0633\u0628\u0629 \u0627\u0644\u0632\u0627\u0648\u064A\u0629 \u0628\u062A\u0646\u0641\u0639 \u062A\u062D\u0633\u0628 \u0627\u0644\u0642\u0648\u0633 \u0623\u0648 \u0627\u0644\u0645\u0633\u0627\u062D\u0629 \u0628\u0627\u0644\u062A\u0646\u0627\u0633\u0628." }
    ]
  }
];
const SOLID_SHAPES = [
  {
    id: "cube",
    ar: "\u0627\u0644\u0645\u0643\u0639\u0628",
    en: "Cube",
    tags: "\u0645\u0643\u0639\u0628 \u062D\u062C\u0645 \u0645\u0633\u0627\u062D\u0629 \u0633\u0637\u062D cube volume surface area euler",
    draw: DRAW.cube,
    laws: [
      { label: "Volume", formula: "V = a\xB3" },
      { label: "Surface Area", formula: "S = 6a\xB2" },
      { label: "Lateral Area", formula: "L = 4a\xB2" },
      { label: "Diagonal", formula: "d = a\u221A3" }
    ],
    theorems: [
      { name: "Euler\u2019s Formula", formula: "F + V \u2212 E = 2  \u2192  6 + 8 \u2212 12 = 2", note: "\u0623\u0648\u062C\u0647 + \u0631\u0624\u0648\u0633 \u2212 \u0623\u062D\u0631\u0641 = 2 (\u064A\u0646\u0627\u064A\u0631 \u0639\u0644\u0649 \u0643\u0644 \u0645\u062C\u0633\u0645\u0627\u062A \u0644\u0627\u0645\u062A\u0646\u062A\u0647\u064A\u0629)." },
      { name: "Pythagoras in 3D", formula: "d\xB2 = a\xB2 + a\xB2 + a\xB2 = 3a\xB2", note: "\u0642\u0637\u0631 \u0627\u0644\u0645\u0643\u0639\u0628 \u0628\u064A\u062A\u062D\u0633\u0628 \u0628\u0641\u064A\u062B\u0627\u063A\u0648\u0631\u0633 \u0645\u0631\u062A\u064A\u0646." }
    ]
  },
  {
    id: "cuboid",
    ar: "\u0645\u062A\u0648\u0627\u0632\u064A \u0627\u0644\u0645\u0633\u062A\u0637\u064A\u0644\u0627\u062A",
    en: "Cuboid",
    tags: "\u0645\u062A\u0648\u0627\u0632\u064A \u0627\u0644\u0645\u0633\u062A\u0637\u064A\u0644\u0627\u062A \u0635\u0646\u062F\u0648\u0642 \u062D\u062C\u0645 cuboid volume surface euler",
    draw: DRAW.cuboid,
    laws: [
      { label: "Volume", formula: "V = l \xD7 w \xD7 h" },
      { label: "Surface Area", formula: "S = 2(lw + lh + wh)" },
      { label: "Lateral Area", formula: "L = 2h(l + w)" },
      { label: "Diagonal", formula: "d = \u221A(l\xB2 + w\xB2 + h\xB2)" }
    ],
    theorems: [
      { name: "Euler\u2019s Formula", formula: "F + V \u2212 E = 2  \u2192  6 + 8 \u2212 12 = 2" },
      { name: "Pythagoras in 3D", formula: "d\xB2 = l\xB2 + w\xB2 + h\xB2" }
    ]
  },
  {
    id: "cylinder",
    ar: "\u0627\u0644\u0623\u0633\u0637\u0648\u0627\u0646\u0629",
    en: "Cylinder",
    tags: "\u0627\u0633\u0637\u0648\u0627\u0646\u0629 \u0623\u0633\u0637\u0648\u0627\u0646\u0629 \u062D\u062C\u0645 cylinder volume curved surface",
    draw: DRAW.cylinder,
    laws: [
      { label: "Volume", formula: "V = \u03C0r\xB2h" },
      { label: "Curved Surface (CSA)", formula: "CSA = 2\u03C0rh" },
      { label: "Total Surface (TSA)", formula: "TSA = 2\u03C0r(r + h)" }
    ],
    theorems: [
      { name: "Net of a Cylinder", formula: "CSA = \u0645\u0633\u062A\u0637\u064A\u0644 \u0637\u0648\u0644\u0647 2\u03C0r \u0648\u0639\u0631\u0636\u0647 h", note: "\u0641\u0643 \u0627\u0644\u0623\u0633\u0637\u0648\u0627\u0646\u0629 = \u0645\u0633\u062A\u0637\u064A\u0644 + \u062F\u0627\u064A\u0631\u062A\u064A\u0646 \u2014 \u0645\u0646\u0647 \u0628\u064A\u064A\u062C\u064A \u0642\u0627\u0646\u0648\u0646 \u0627\u0644\u0645\u0633\u0627\u062D\u0629 \u0627\u0644\u062C\u0627\u0646\u0628\u064A\u0629." }
    ]
  },
  {
    id: "cone",
    ar: "\u0627\u0644\u0645\u062E\u0631\u0648\u0637",
    en: "Cone",
    tags: "\u0645\u062E\u0631\u0648\u0637 \u062D\u062C\u0645 \u0631\u0627\u0632\u0645 cone slant height volume",
    draw: DRAW.cone,
    laws: [
      { label: "Volume", formula: "V = [1/3] \xD7 \u03C0r\xB2h" },
      { label: "Slant Height", formula: "l = \u221A(r\xB2 + h\xB2)" },
      { label: "Curved Surface (CSA)", formula: "CSA = \u03C0rl" },
      { label: "Total Surface (TSA)", formula: "TSA = \u03C0r(l + r)" }
    ],
    theorems: [
      { name: "Pythagoras\u2019 Theorem", formula: "l\xB2 = r\xB2 + h\xB2", note: "\u0627\u0644\u0631\u0627\u0632\u0645 (\u0627\u0644\u0631\u0627\u0633\u0645) \u0648\u0627\u0644\u0646\u0642 \u0648\u0627\u0644\u0627\u0631\u062A\u0641\u0627\u0639 \u0628\u064A\u0639\u0645\u0644\u0648\u0627 \u0645\u062B\u0644\u062B \u0642\u0627\u0626\u0645 \u2014 \u0641\u064A\u062B\u0627\u063A\u0648\u0631\u0633 \u0628\u064A\u0637\u0644\u0639 \u0627\u0644\u0631\u0627\u0632\u0645." },
      { name: "Volume Ratio", formula: "V(\u0627\u0644\u0645\u062E\u0631\u0648\u0637) = [1/3] \xD7 V(\u0627\u0644\u0623\u0633\u0637\u0648\u0627\u0646\u0629)", note: "\u0627\u0644\u0645\u062E\u0631\u0648\u0637 \u0628\u064A\u0627\u062E\u062F \u062B\u0644\u062B \u062D\u062C\u0645 \u0627\u0644\u0623\u0633\u0637\u0648\u0627\u0646\u0629 \u0628\u0646\u0641\u0633 \u0627\u0644\u0646\u0642 \u0648\u0627\u0644\u0627\u0631\u062A\u0641\u0627\u0639." }
    ]
  },
  {
    id: "sphere",
    ar: "\u0627\u0644\u0643\u0631\u0629",
    en: "Sphere",
    tags: "\u0643\u0631\u0629 \u062D\u062C\u0645 \u0645\u0633\u0627\u062D\u0629 sphere volume surface area",
    draw: DRAW.sphere,
    laws: [
      { label: "Volume", formula: "V = [4/3] \xD7 \u03C0r\xB3" },
      { label: "Surface Area", formula: "S = 4\u03C0r\xB2" }
    ],
    theorems: [
      { name: "Great Circle", formula: "\u0623\u0643\u0628\u0631 \u062F\u0627\u0626\u0631\u0629 \u0641\u064A \u0627\u0644\u0643\u0631\u0629 = \u062F\u0627\u064A\u0631\u0629 \u0639\u0646\u062F\u0647\u0627 \u0646\u0635\u0641 \u0642\u0637\u0631 \u0627\u0644\u0643\u0631\u0629", note: "\u0645\u0631\u0643\u0632\u0647\u0627 = \u0645\u0631\u0643\u0632 \u0627\u0644\u0643\u0631\u0629 \u0648\u0646\u0635\u0641 \u0642\u0637\u0631\u0647\u0627 = r." }
    ]
  },
  {
    id: "pyramid",
    ar: "\u0627\u0644\u0647\u0631\u0645 \u0627\u0644\u0631\u0628\u0627\u0639\u064A \u0627\u0644\u0642\u0627\u0626\u0645",
    en: "Square Pyramid",
    tags: "\u0647\u0631\u0645 \u062D\u062C\u0645 \u0642\u0627\u0639\u062F\u0629 pyramid volume slant euler",
    draw: DRAW.pyramid,
    laws: [
      { label: "Volume", formula: "V = [1/3] \xD7 Base Area \xD7 h = [1/3] \xD7 a\xB2 \xD7 h" },
      { label: "Base Area", formula: "Base = a\xB2 (\u0642\u0627\u0639\u062F\u0629 \u0645\u0631\u0628\u0639\u0629)" },
      { label: "Slant Height", formula: "l = \u221A( h\xB2 + [a/2]\xB2 )" }
    ],
    theorems: [
      { name: "Euler\u2019s Formula", formula: "F + V \u2212 E = 2  \u2192  5 + 5 \u2212 8 = 2" },
      { name: "Pythagoras\u2019 Theorem", formula: "l\xB2 = h\xB2 + [a/2]\xB2", note: "\u0627\u0644\u0627\u0631\u062A\u0641\u0627\u0639 \u0628\u064A\u0646\u0635\u0641 \u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0641\u064A \u0627\u0644\u0647\u0631\u0645 \u0627\u0644\u0642\u0627\u0626\u0645 \u2014 \u0641\u064A\u062B\u0627\u063A\u0648\u0631\u0633 \u0628\u064A\u0637\u0644\u0639 \u0627\u0644\u0631\u0627\u0632\u0645." }
    ]
  }
];
const MUST_KNOW = [
  { title: "Pythagoras\u2019 Theorem (Euclid I.47)", body: "In a right triangle: (hypotenuse)\xB2 = (leg 1)\xB2 + (leg 2)\xB2 \u2192 c\xB2 = a\xB2 + b\xB2. Converse (Euclid I.48): if c\xB2 = a\xB2 + b\xB2 then the triangle is right-angled and the LONGEST side is the hypotenuse." },
  { title: "Similarity Ratios (Euclid VI)", body: "If two shapes are similar with ratio k: perimeters ratio = k , areas ratio = k\xB2 , volumes ratio = k\xB3." },
  { title: "Angle Facts (Euclid I.32 / I.15)", body: "Triangle angles sum = 180\xB0 , quadrilateral = 360\xB0 , angles on a straight line = 180\xB0 , vertically opposite angles are equal." },
  { title: "Area & Volume Unit Conversions", body: "1 cm\xB2 = 100 mm\xB2 , 1 m\xB2 = 10,000 cm\xB2 , 1 m\xB3 = 1,000,000 cm\xB3 , 1 litre = 1,000 cm\xB3." }
];
function Frac({ num, den }) {
  return <span dir="ltr" className="inline-flex flex-col items-center align-middle leading-none font-bold">
      <span className="px-1">{num}</span>
      <span aria-hidden="true" className="w-full border-t-[1.5px] border-current my-[2px]" />
      <span className="px-1">{den}</span>
    </span>;
}
function renderFormula(formula) {
  var re = /\[([^[\]/]+)\/([^[\]/]+)\]/g;
  var out = [];
  var last = 0;
  var k = 0;
  var m;
  while ((m = re.exec(formula)) !== null) {
    if (m.index > last) out.push(formula.slice(last, m.index));
    out.push(<Frac key={"frac-" + k} num={m[1]} den={m[2]} />);
    k = k + 1;
    last = m.index + m[0].length;
  }
  if (last < formula.length) out.push(formula.slice(last));
  if (out.length === 0) return formula;
  return out;
}
function LawRow({ l }) {
  return <div className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 border border-border/40 px-2.5 py-2">
      <span className="text-muted-foreground shrink-0 text-xs font-bold mt-0.5">{l.label}</span>
      <span
    dir="ltr"
    className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 font-bold text-foreground text-[13px] text-left leading-relaxed"
  >
        {renderFormula(l.formula)}
      </span>
    </div>;
}
function TheoremRow({ t }) {
  return <div className="rounded-lg border border-teal-500/25 bg-teal-500/5 px-3 py-2.5 space-y-1">
      <div className="flex items-start justify-between gap-2">
        <p dir="ltr" className="text-xs font-bold text-teal-700 dark:text-teal-400 text-left">{t.name}</p>
      </div>
      <p dir="auto" className="text-[13px] font-semibold text-foreground leading-relaxed">{renderFormula(t.formula)}</p>
      {t.note && <p className="text-[11px] text-muted-foreground leading-relaxed">{t.note}</p>}
    </div>;
}
function ShapeCard({ s, onOpen }) {
  return <Card
    role="button"
    tabIndex={0}
    aria-label={s.en + " \u2014 open all laws"}
    onClick={function() {
      onOpen(s);
    }}
    onKeyDown={function(e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onOpen(s);
      }
    }}
    className="overflow-hidden group hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
  >
      <div className="flex items-center justify-center h-40 border-b border-border/50 bg-gradient-to-br from-emerald-500/8 via-transparent to-amber-500/8">
        {s.draw}
      </div>
      <CardContent className="p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 dir="ltr" className="font-black text-foreground text-base text-left">{s.en}</h3>
          <span className="text-[11px] font-semibold text-muted-foreground">{s.ar}</span>
        </div>
        <ul className="space-y-1.5">
          {s.laws.map(function(l, i) {
    return <li key={i}><LawRow l={l} /></li>;
  })}
        </ul>
        <button
    type="button"
    onClick={function(e) {
      e.stopPropagation();
      onOpen(s);
    }}
    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-500/15 transition-colors"
  >
          <ScrollText className="h-3.5 w-3.5" />
          All Laws + Theorems ({s.theorems.length}) — اضغط هنا
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </CardContent>
    </Card>;
}
export function GeometryLaws() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  var q = query.trim().toLowerCase();
  var flat = useMemo(function() {
    if (!q) return FLAT_SHAPES;
    return FLAT_SHAPES.filter(function(s) {
      var hay = (s.ar + " " + s.en + " " + s.tags + " " + s.laws.map(function(l) {
        return l.label;
      }).join(" ") + " " + s.theorems.map(function(t) {
        return t.name;
      }).join(" ")).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }, [q]);
  var solids = useMemo(function() {
    if (!q) return SOLID_SHAPES;
    return SOLID_SHAPES.filter(function(s) {
      var hay = (s.ar + " " + s.en + " " + s.tags + " " + s.laws.map(function(l) {
        return l.label;
      }).join(" ") + " " + s.theorems.map(function(t) {
        return t.name;
      }).join(" ")).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }, [q]);
  return <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1">
        {
    /* Header */
  }
        <div className="border-b bg-gradient-to-b from-emerald-500/8 to-transparent">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <a
    href="/"
    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-foreground hover:bg-muted transition-colors"
  >
                <ArrowRight className="h-4 w-4" />
                رجوع للرئيسية
              </a>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-full px-3 py-1.5">
                <Ruler className="h-3.5 w-3.5" />
                Mr. Sherif ElSayed
              </span>
            </div>
            <div className="text-center space-y-2">
              <h1 dir="ltr" className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
                Geometry <span className="text-emerald-600 dark:text-emerald-400">Laws</span>
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground font-medium">
                Every Area, Perimeter & Volume law in English — اضغط على أي شكل يفتح لك كل قوانينه ونظرياته (Pythagoras & Euclid)
              </p>
            </div>
            {
    /* Search */
  }
            <div className="relative max-w-md mx-auto">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
    type="search"
    value={query}
    onChange={function(e) {
      setQuery(e.target.value);
    }}
    placeholder="ابحث: Triangle, Circle, Cone, Pythagoras, مثلث…"
    aria-label="ابحث في قوانين الهندسة"
    className="w-full h-11 pr-10 pl-4 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/50"
  />
            </div>
          </div>
        </div>

        {
    /* Flat shapes */
  }
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-4">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center h-8 w-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <Ruler className="h-4 w-4" />
            </span>
            <h2 dir="ltr" className="text-lg font-bold text-foreground">Plane Shapes — Area & Perimeter</h2>
          </div>
          {flat.length === 0 && solids.length === 0 ? <p className="text-center text-muted-foreground py-10 text-sm">مفيش شكل بالاسم ده — جرب كلمة تانية (مثل «Triangle» أو «مربع»)</p> : flat.length === 0 ? null : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {flat.map(function(s) {
    return <ShapeCard key={s.id} s={s} onOpen={setSelected} />;
  })}
            </div>}
        </section>

        {
    /* Solid shapes */
  }
        {solids.length > 0 && <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-8 space-y-4">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center h-8 w-8 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <Box className="h-4 w-4" />
              </span>
              <h2 dir="ltr" className="text-lg font-bold text-foreground">Solid Shapes — Volume & Surface Area</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {solids.map(function(s) {
    return <ShapeCard key={s.id} s={s} onOpen={setSelected} />;
  })}
            </div>
          </section>}

        {
    /* Must-know laws */
  }
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-12 space-y-4">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center h-8 w-8 rounded-lg bg-teal-500/12 text-teal-600 dark:text-teal-400">
              <Sparkles className="h-4 w-4" />
            </span>
            <h2 dir="ltr" className="text-lg font-bold text-foreground">Must-Know Theorems</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {MUST_KNOW.map(function(m, i) {
    return <Card key={i} className="border-teal-500/25 bg-teal-500/5">
                  <CardContent className="p-4 space-y-1.5">
                    <h3 dir="ltr" className="font-bold text-foreground text-sm text-left">{m.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{m.body}</p>
                  </CardContent>
                </Card>;
  })}
          </div>
        </section>
      </main>

      {
    /* Full law sheet for the clicked shape */
  }
      <Dialog open={!!selected} onOpenChange={function(open) {
    if (!open) setSelected(null);
  }}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto custom-scrollbar" dir="rtl">
          {selected && <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 flex-wrap">
                  <span dir="ltr" className="text-emerald-600 dark:text-emerald-400">{selected.en}</span>
                  <span className="text-sm font-medium text-muted-foreground">{selected.ar}</span>
                </DialogTitle>
              </DialogHeader>
              <div className="flex items-center justify-center rounded-xl border border-border/50 bg-gradient-to-br from-emerald-500/8 via-transparent to-amber-500/8 py-2">
                {selected.draw}
              </div>
              <div className="space-y-2">
                <p dir="ltr" className="text-xs font-black uppercase tracking-wide text-muted-foreground text-left">Laws</p>
                <div className="space-y-1.5">
                  {selected.laws.map(function(l, i) {
    return <LawRow key={i} l={l} />;
  })}
                </div>
              </div>
              <div className="space-y-2">
                <p dir="ltr" className="text-xs font-black uppercase tracking-wide text-muted-foreground text-left">Theorems — Pythagoras & Euclid</p>
                <div className="space-y-2">
                  {selected.theorems.map(function(t, i) {
    return <TheoremRow key={i} t={t} />;
  })}
                </div>
              </div>
            </>}
        </DialogContent>
      </Dialog>

      <footer className="mt-auto border-t bg-background/60 py-4 text-center text-xs text-muted-foreground">
        Mr. Sherif ElSayed — مستر شريف السيد • Geometry Laws — قوانين الهندسة
      </footer>
    </div>;
}
