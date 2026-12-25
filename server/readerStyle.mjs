export const readerStyle = /* CSS */ `
@font-face {
  font-family: DM;
  src: url("/reader.woff2") format("woff2");
  font-weight: 100 900;
  font-display: swap;
}
* {
  box-sizing: border-box;
}
html {
  --ink: #202332;
  --dim: #565e75;
  --violet: #6038ce;
  --line: #dedfe8;
  --paper: #fff;
  --soft: #f6f5fb;
  --note: #fff3bd;
  --noteInk: #473614;
  --accent: #e4ddff;
  scroll-padding-top: 25px;
  color-scheme: light dark;
}
body {
  margin: 0;
  background: var(--paper);
  color: var(--ink);
  font-family: DM, system-ui, sans-serif;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
header,
footer,
.hero,
.walk {
  width: min(88%, 1200px);
  margin: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
}
header {
  padding: 24px 0;
  border-bottom: 1px solid var(--line);
}
nav,
footer,
.go,
.brand,
.links {
  display: flex;
  align-items: center;
}
nav,
.links {
  gap: 26px;
  flex-wrap: wrap;
}
nav,
footer {
  font-size: 14px;
  font-weight: 580;
}
footer {
  padding: 30px 0 48px;
  flex-wrap: wrap;
  border-top: 1px solid var(--line);
}
footer span {
  font-size: 13px;
  color: var(--dim);
}
a {
  color: var(--violet);
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}
a:focus-visible,
[tabindex]:focus-visible {
  outline: 3px solid var(--violet);
  outline-offset: 5px;
  border-radius: 4px;
}
a:hover {
  text-decoration: underline;
}
.go,
.brand,
nav a,
.sample {
  text-decoration: none;
}
.brand {
  color: var(--ink);
  font-size: 20px;
  letter-spacing: 0.09em;
  font-weight: 820;
  gap: 10px;
}
.go {
  display: inline-flex;
  font-weight: 650;
  gap: 11px;
  min-height: 36px;
}
.go svg {
  flex-shrink: 0;
}
.outline,
.primary {
  border-radius: 10px;
  padding: 10px 16px;
}
.outline {
  border: 1px solid var(--line);
  color: var(--ink);
}
.primary {
  background: #6038ce;
  color: white;
  padding: 15px 22px;
  font-size: 16px;
}
.outline:hover,
.primary:hover {
  text-decoration: none;
  box-shadow: 0 3px 13px #34246520;
}
.primary:hover {
  background: #4f26b9;
}
.skip {
  position: fixed;
  left: 10px;
  top: -150px;
  z-index: 3;
  padding: 10px;
  background: var(--paper);
}
.skip:focus {
  top: 12px;
}
h1,
h2,
p,
figure {
  margin: 0;
}
h1,
h2 {
  letter-spacing: -0.054em;
  font-weight: 660;
  text-wrap: balance;
}
h1 {
  font-size: clamp(46px, 5.15vw, 76px);
  line-height: 1.045;
}
.hero {
  padding: clamp(52px, 7vw, 98px) 0;
  gap: 5%;
}
.pitch {
  flex: 1 1 47%;
}
.pitch p,
.walk p {
  max-width: 44ch;
  color: var(--dim);
  font-size: clamp(17px, 1.5vw, 21px);
  line-height: 1.55;
  margin: 24px 0 30px;
}
.canvas {
  position: relative;
  flex: 1 1 48%;
  aspect-ratio: 1.12;
  background:
    radial-gradient(circle, #9088b74a 0.85px, transparent 1.1px) center/17px
      17px,
    var(--soft);
  border-radius: 26px;
  isolation: isolate;
  container-type: inline-size;
  border: 1px solid var(--line);
}
.threads {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: none;
  stroke: #9276dc;
  stroke-width: 2;
  z-index: -1;
}
.canvas small,
.byline,
.tag {
  font-size: 13px;
  font-weight: 620;
  color: var(--violet);
}
.canvas small {
  font-size: clamp(11px, 2.45cqw, 15px);
  display: flex;
  align-items: center;
  gap: 6px;
}
.photo,
.question,
.sample {
  position: absolute;
  border-radius: 2.4cqw;
  box-shadow:
    0 6px 16px #27244112,
    0 1px 3px #1710381a;
}
.photo,
.sample {
  background: var(--paper);
  color: var(--ink);
  border: 1px solid var(--line);
}
.question {
  top: 11%;
  left: 7%;
  width: 49%;
  padding: 3.6cqw 4cqw 4.3cqw;
  transform: rotate(-3deg);
  color: var(--noteInk);
  background: var(--note);
  font-size: 4.05cqw;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.02em;
}
.question small {
  color: #73540c;
  margin-bottom: 1.6cqw;
}
.photo {
  top: 35%;
  right: 5%;
  width: 51%;
  padding: 1.4cqw;
  transform: rotate(3deg);
}
.photo img {
  width: 100%;
  aspect-ratio: 1.5;
  object-fit: cover;
  display: block;
  border-radius: 1.4cqw;
}
.photo small {
  justify-content: flex-end;
  padding: 1cqw 0.9cqw 0.25cqw;
  color: var(--dim);
}
.sample {
  bottom: 8%;
  left: 11%;
  width: 41%;
  padding: 3.4cqw 3.6cqw;
  line-height: 1.35;
}
.sample strong {
  display: block;
  letter-spacing: -0.05em;
  font-size: 6.1cqw;
  margin: 1.5cqw 0 0.3cqw;
}
.sample span {
  display: block;
  font-size: clamp(11px, 2.6cqw, 16px);
  color: var(--dim);
}
.sample small:last-child {
  border-top: 1px solid var(--line);
  margin-top: 2cqw;
  padding-top: 1.8cqw;
  justify-content: space-between;
}
.sample:hover {
  text-decoration: none;
  border-color: var(--violet);
}
.walk {
  border-top: 1px solid var(--line);
  padding: 66px 0;
  align-items: start;
  gap: 8%;
}
.walk > div {
  flex: 1;
}
.walk p {
  margin: 0 0 16px;
  font-size: 18px;
}
.walk .tag {
  font-size: 15px;
  color: var(--violet);
  margin-bottom: 10px;
}
h2 {
  font-size: clamp(30px, 3.1vw, 44px);
  line-height: 1.1;
}
article {
  width: min(88%, 735px);
  margin: clamp(40px, 6vw, 85px) auto 90px;
}
article h1 {
  font-size: clamp(38px, 4.5vw, 62px);
  margin: 12px 0 32px;
}
article > p {
  font:
    clamp(19px, 1.8vw, 23px)/1.7 Georgia,
    serif;
  margin: 1.2em 0;
  white-space: pre-line;
}
article > p:first-of-type {
  font-size: clamp(21px, 2vw, 26px);
}
.cite {
  font:
    600 0.74em DM,
    sans-serif;
  vertical-align: super;
  text-decoration: none;
}
.chart {
  margin: 34px 0;
  padding: 26px 30px;
  background: var(--soft);
  border: 1px solid var(--line);
  border-radius: 16px;
}
figcaption {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 5px;
  font-weight: 660;
  font-size: 19px;
}
figcaption span,
.chart small,
.credit {
  color: var(--dim);
  font-size: 14px;
}
table {
  margin: 18px 0;
  width: 100%;
  font-size: 15px;
  border-collapse: collapse;
  text-align: left;
  font-variant-numeric: tabular-nums;
}
thead th {
  font-weight: 500;
  font-size: 13px;
  color: var(--dim);
  border-bottom: 1px solid var(--line);
  padding-bottom: 6px;
}
tbody th {
  font-weight: 540;
  width: 29%;
  padding: 5px 4px 5px 0;
}
thead th:last-child {
  text-align: right;
}
td {
  position: relative;
  text-align: right;
}
td i {
  position: absolute;
  left: 0;
  right: 3em;
  top: calc(50% - 5px);
  height: 10px;
  background: linear-gradient(
    90deg,
    var(--violet) var(--size),
    var(--accent) var(--size)
  );
  border-radius: 3px;
}
article section {
  border-top: 1px solid var(--line);
  padding-top: 32px;
  margin: 40px 0;
}
article h2 {
  font-size: 30px;
}
ol {
  padding-left: 1.25em;
}
li {
  padding: 14px 12px;
  line-height: 1.7;
  color: var(--dim);
  font-size: 15px;
}
li::marker {
  color: var(--violet);
  font-weight: bold;
}
li:target {
  background: var(--soft);
  border-radius: 10px;
}
blockquote {
  margin: 0 0 10px;
  color: var(--ink);
  font:
    19px/1.55 Georgia,
    serif;
}
.proof nav,
.proof footer,
.proof .skip {
  display: none;
}
.proof a {
  pointer-events: none;
}
.proof header {
  padding: 16px 0;
}
@media (prefers-reduced-motion: no-preference) {
  html {
    scroll-behavior: smooth;
  }
  .go,
  .sample,
  .go svg {
    transition:
      transform 0.2s ease,
      background-color 0.2s ease,
      border-color 0.2s ease,
      box-shadow 0.2s ease;
  }
  .go:hover svg {
    transform: translateX(3px);
  }
  .go:active,
  .sample:active {
    transform: scale(0.98);
  }
  .sample:hover {
    transform: translateY(-3px);
  }
}
@media (max-width: 820px) {
  .hero,
  .walk {
    flex-direction: column;
    align-items: start;
    gap: 36px;
  }
  .hero {
    padding: 50px 0;
  }
  .canvas {
    width: min(100%, 550px);
    align-self: center;
    flex: none;
  }
  .walk {
    gap: 18px;
    padding: 38px 0;
  }
  .pitch h1 {
    max-width: 16ch;
  }
  .pitch p {
    margin: 20px 0 24px;
  }
  .links {
    gap: 10px 20px;
  }
  header,
  footer {
    padding: 18px 0;
    gap: 18px 12px;
  }
  nav {
    gap: 14px;
  }
  footer span {
    order: 3;
    width: 100%;
  }
}
@media (max-width: 590px) {
  nav > a:first-child {
    display: none;
  }
  header,
  footer,
  .hero,
  .walk,
  article {
    width: 90%;
  }
  .brand {
    font-size: 16px;
    gap: 7px;
  }
  .brand img {
    width: 24px;
  }
  .outline {
    font-size: 13px;
    padding: 8px 10px;
  }
  .go {
    gap: 6px;
  }
  .hero {
    padding: 36px 0;
  }
  .hero h1 {
    font-size: clamp(38px, 10vw, 48px);
  }
  .chart {
    padding: 18px 12px;
  }
  .chart small {
    font-size: 12px;
  }
  tbody th {
    width: 37%;
  }
  table {
    font-size: 13px;
  }
  .sample small {
    font-size: clamp(9px, 2.9cqw, 12px);
  }
  .photo small,
  .question small {
    font-size: 3cqw;
  }
  .sample span {
    font-size: 3cqw;
  }
  .question {
    font-size: 4.4cqw;
  }
  .sample {
    left: 7%;
    width: 45%;
  }
  article h1 {
    font-size: 35px;
  }
}
@media (prefers-color-scheme: dark) {
  html {
    --ink: #f6f5fd;
    --dim: #c7c9d8;
    --violet: #bea8ff;
    --line: #414250;
    --paper: #191a22;
    --soft: #252633;
    --accent: #45405b;
  }
  .brand img {
    filter: brightness(1.6);
  }
}
@media print {
  nav,
  footer,
  .outline,
  .links {
    display: none;
  }
  article {
    width: 100%;
    margin: 15px 0;
    color: black;
  }
  .chart,
  li {
    break-inside: avoid;
  }
}

.intro{text-align:center;margin:clamp(48px,7vw,104px) auto 52px;width:min(94%,1100px)}
.intro h1{font-size:clamp(48px,7.3vw,112px);letter-spacing:-.075em;max-width:none;font-weight:720}
.intro em{display:block;color:var(--violet);font:italic 1.04em/.99 Georgia,serif;letter-spacing:-.072em}
.intro p{max-width:53ch;margin:26px auto;line-height:1.5}
.actions{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
.actions a{padding:14px 22px;border-radius:100px}
.demo{margin:auto;width:min(94%,1080px);min-width:0;border:0;text-align:center;padding:0}
.demo legend,.demo input{position:absolute;clip-path:inset(50%);height:1px;width:1px;overflow:hidden}
.demo label{display:inline-block;cursor:pointer;font-weight:600;padding:10px 19px;border-radius:40px;color:var(--dim);font-size:15px}
.demo input:checked+label{background:var(--ink);color:var(--paper)}
.demo input:focus-visible+label{outline:3px solid var(--violet);outline-offset:3px}
.stage{margin:20px auto 78px;padding:clamp(8px,2vw,28px);border-radius:28px;background:linear-gradient(125deg,#8676ec,#bfb3ff 42%,#f6ccaa 97%);box-shadow:0 28px 55px -32px #50329966;text-align:left}
.stage>div{display:none;background:var(--paper);border-radius:18px;align-items:center;overflow:hidden;min-height:440px;grid-template-columns:55% 45%}
#board:checked~.stage .boardPane,#numbers:checked~.stage .dataPane,#brief:checked~.stage .briefPane{display:grid}
.stage .canvas{width:100%;border-radius:0}
.demoCopy,.excerpt{padding:clamp(22px,3.5vw,54px)}
.demoCopy small{color:var(--violet);font-weight:650}
.demoCopy h2,.questions h2{font-size:clamp(34px,3.5vw,52px);margin:14px 0;line-height:1.05}
.demoCopy p,.questions p{color:var(--dim);line-height:1.55;margin:16px 0}
.excerpt p{font:19px/1.6 Georgia,serif;margin:18px 0}
.stage .chart{margin:10px;width:auto}
.questions{width:min(88%,840px);margin:68px auto}
.questions details{border-bottom:1px solid var(--line);padding:20px 0}
.questions summary{cursor:pointer;font-weight:600}
@media(prefers-reduced-motion:no-preference){.stage>div{animation:arrive .28s ease-out} @keyframes arrive{from{opacity:.65;transform:translateY(5px)}}.demo label{transition:background-color .2s,color .2s}}
@media(max-width:820px){.stage>div{grid-template-columns:minmax(0,1fr)}.stage .canvas{margin:auto}.demo label{padding:10px 14px}.intro p{width:92%}.stage .chart{padding:10px}.stage table{font-size:13px}}
.brand{white-space:nowrap;flex-shrink:0}
@media(max-width:590px){header nav>a:not(.go){display:none}header .go{white-space:nowrap;padding:10px}header{gap:6px}.intro h1{font-size:clamp(38px,13vw,54px)}}
`;
