// An exploded view of the RC522 module and the most recent tag.
// Coordinates are illustration units, not a PCB manufacturing drawing.
const repeat = (count, render) =>
  Array.from({ length: count }, (_, j) => render(j)).join("");
const project = "matrix(.89 -.38 .68 .51 25 183)";
export function moduleView(alias) {
  return `<svg viewBox="0 0 458 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustration of an MFRC522 reader and RFID card">
<defs>
<linearGradient id="pcb" x2=".95" y2=".35"><stop stop-color="#23559c"/><stop offset=".48" stop-color="#066fc4"/><stop offset="1" stop-color="#238be0"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0.9" y2="1"><stop stop-color="#fff29c"/><stop offset=".45" stop-color="#ffdc55"/><stop offset="1" stop-color="#ffb613"/></linearGradient>
<linearGradient id="tin"><stop stop-color="#777e8b"/><stop offset=".5" stop-color="#f5faff"/><stop offset="1" stop-color="#8493a3"/></linearGradient>
<filter id="led" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="11"/></filter>
</defs>
<g transform="translate(0 16) ${project}"><rect width="300" height="200" rx="8" fill="#000" opacity=".8" filter="url(#shadow)"/></g>
<g transform="translate(0 6) ${project}"><rect width="300" height="200" rx="8" fill="#103162" stroke="#4076aa"/></g>
<g transform="${project}">
<rect width="300" height="200" rx="8" fill="url(#pcb)" stroke="#88c4ff" stroke-width="1.9"/>
<g fill="none" stroke="#8bcbff" stroke-width="1.2" opacity=".6">
${repeat(8, (j) => `<path d="M17 ${34 + 19 * j} H${28 + j} L60 ${84 + j * 5} H81"/>`)}
${repeat(6, (j) => `<path d="M${57 + 7 * j} 46 V${80 - j * 3} L${89 + 7 * j} 110 V155"/>`)}
${repeat(5, (j) => `<path d="M${75 + j * 5} 105 v${27 - j * 3} l32 32 h35"/>`)}
</g>
<g fill="none" stroke="#c2e9ff" stroke-width="2.6">
${repeat(5, (j) => `<rect x="${132 + j * 5}" y="${9 + j * 5}" width="${159 - j * 10}" height="${182 - j * 10}" rx="${18 - j * 2}"/>`)}
</g>
<path d="M114 95 H165 M114 104 H165" stroke="#bce6ff" fill="none" stroke-width="3"/>
<rect x="128" y="90" width="30" height="19" fill="#0e72bd"/>
<g fill="none" stroke="#c4edff" stroke-linecap="round" stroke-width="4">
${repeat(4, (n) => `<path d="M${212 + n * 9} ${92 - n * 6} q${6 + n * 5} ${8 + n * 6} 0 ${16 + n * 12}"/>`)}
<circle cx="200" cy="100" r="3" fill="#fff"/></g>
<g font-family="monospace" fill="white" font-size="8" font-weight="bold">
<text x="178" y="146" font-size="10">RFID-RC522</text>
<text x="48" y="18" font-size="9">MFRC522</text>
${["SDA", "SCK", "MOSI", "MISO", "IRQ", "GND", "RST", "3.3V"].map((n, j) => `<text x="22" y="${36 + 19 * j}">${n}</text><rect x="5" y="${25 + j * 19}" width="15" height="17" fill="#111822"/><circle cx="12" cy="${33 + 19 * j}" r="5" fill="#b97821" stroke="#ffecc4"/><path d="M12 ${33 + 19 * j}l9 -12" stroke="#826126" stroke-width="5"/><path d="M11 ${32 + 19 * j}l9 -12" stroke="#ffe698" stroke-width="2.6"/>`).join("")}
</g>
${[11, 189].map((y) => `<circle cx="11" cy="${y}" r="6" stroke="url(#tin)" fill="#121821" stroke-width="3"/>`).join("")}
<g transform="translate(79 99) rotate(45)">
${repeat(4, (n) => `<g transform="rotate(${n * 90})">${repeat(8, (j) => `<rect x="${j * 5 - 19}" y="-30" width="3" height="9" fill="url(#tin)"/>`)}</g>`)}
<rect x="-23" y="-22" height="47" width="47" fill="#030a14" rx="2"/><rect x="-24" y="-24" height="46" width="46" fill="#222831" stroke="#79818d" rx="2"/><circle cx="-19" cy="-18" r="2" fill="#899198"/><text font-family="monospace" fill="#bcc6ce" font-size="8" x="-16" y="1">NXP</text><text font-family="monospace" fill="#a9b1bc" font-size="6" x="-16" y="10">RC522</text>
</g>
${[
  [52, 32],
  [52, 43],
  [54, 54],
  [87, 43],
  [87, 54],
  [111, 69],
  [111, 80],
  [111, 93],
  [111, 105],
  [111, 117],
  [111, 130],
  [81, 141],
  [81, 153],
  [49, 165],
  [49, 177],
  [84, 180],
]
  .map(
    ([x, y], n) =>
      `<g transform="translate(${x} ${y})"><rect width="16" height="7" rx="1" fill="url(#tin)" stroke="#283941"/><rect x="4" width="8" height="7" fill="${n % 3 ? "#202731" : "#dfad68"}"/></g>`,
  )
  .join("")}
<rect x="44" y="133" width="28" height="15" rx="6" fill="#1d3149"/><rect x="45" y="130" width="28" height="15" rx="6" fill="url(#tin)"/>
<rect x="108" y="157" width="14" height="21" fill="url(#tin)" stroke="#122038"/>
<g class="power"><circle cx="115" cy="167" r="10" fill="#00ffa2" filter="url(#led)"/><rect x="109" y="161" width="12" height="12" fill="#aaffca"/></g>
<ellipse cx="210" cy="65" rx="77" ry="52" fill="#063363" opacity=".6" filter="url(#shadow)"/>
</g>
<g class="rf" stroke="#ffdf67" fill="none">${repeat(3, (n) => `<ellipse cx="280" cy="${117 - n * 13}" rx="${70 - 8 * n}" ry="${24 - 3 * n}" opacity="${0.35 + n * 0.22}" stroke-width="1.5" />`)}</g>
<g class="tag">
<g transform="matrix(.89 -.38 .68 .51 168 78)">
<rect y="4" width="169" height="105" rx="10" fill="#c68b12" stroke="#ffe375"/>
<rect width="169" height="105" rx="10" fill="url(#gold)" stroke="#fff2b0" stroke-width="1.6"/>
<path d="M7 25V11Q7 6 12 6H155" stroke="#fff7ce" fill="none" opacity=".7"/>
<g transform="translate(24 25)" stroke="#231e12" fill="none" stroke-width="3" stroke-linecap="round">${repeat(4, (n) => `<path d="M${n * 6} ${-3 - 3 * n}q${3 + n * 2} ${3 + n * 3} 0 ${6 + n * 6}"/>`)}</g>
<g fill="#211b0d" font-family="monospace" font-weight="bold">
<text x="152" y="28" text-anchor="end" font-size="12">RFID</text>
${repeat(34, (j) => `<rect x="${17 + j * 3}" y="60" width="${[2, 1, 1, 2.7, 1, 1.7, 2.4][j % 7]}" height="15"/>`)}
<text x="17" y="91" font-size="11" letter-spacing="1">${alias}</text></g>
</g></g></svg>`;
}
