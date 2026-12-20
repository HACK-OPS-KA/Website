/* All words on the page, separate from the art. Draft copy: rewrite freely.
 * The letter is printed on the back of the tree, so shorter is better there. `p` = URL parameters: to, org, op, from. */
/* polaroids: small 320×240 crops of this year's ops (photos/sm), no captions */
window.CARD_PHOTOS = Array.from({ length: 64 }, (_, i) => `sm/p${String(i + 1).padStart(2, "0")}.webp`)
  .filter(f => !/p0[128]\./.test(f))          // p01, p02, p08 are the group photos below, in better quality
  .concat(["sm/g1.webp", "sm/g2.webp", "sm/g3.webp", "sm/g4.webp"]);
/* the four big group photos (480×360, the rest are 320×240): they land on top, a bit bigger, where the tree,
 * cable and greeting hide the least. Most important first: g1 KA:Ignite crowd, g2 the brick-room group,
 * g3 Game Jam München, g4 Bare Metal. */
window.CARD_GROUPS = ["sm/g1.webp", "sm/g2.webp", "sm/g3.webp", "sm/g4.webp"];

window.CARD_COPY = {
  en: {
    title: "A card from HACK//OPS",
    plug: "plug it in",
    turn: "drag or tap the tree to turn it",
    ornament: "A Christmas tree circuit board. Press Enter to plug it in, then again to turn it around.",
    hint: "drag or tap the card to flip it",
    label: "Christmas card. Press Enter to flip it over.",
    wish: "The HACK//OPS team wishes you a",
    banner: "Merry Christmas!",
    greeting: p => `Dear ${p.to || "friend"},`,
    sign: p => (p.from ? `- ${p.from} & the HACK//OPS crew` : "- the HACK//OPS crew"),
    /* The letter on the back of the tree, line by line as laid out in Figma (page "Xmas Tree 2026").
     * [top of the block in mm from the tree tip, line, line, …]: Figma y / 10; extra lines sit 1.32 × size lower. */
    backSize: 1.9,
    back: {
      thanks: [
        [11.4, "Dear friend,"],
        [15.7, "This year, more"],
        [18.4, "than 150"],
        [21.1, "people joined"],
        [23.8, "our ops to build"],
        [26.5, "robots, games and"],
        [29.2, "some very cursed AI."],
        [31.9, "None of that happens"],
        [34.6, "without partners like you."],
        [40.4, "Thank you for making", "HACK//OPS real!"],
        [48.8, "Merry Christmas & see you in 2027"],
        [52.3, "- the HACK//OPS crew"],
        [57.6, "P.S. the photos are from this year's ops"],
        [63.1, "Every face in", "there says", "thanks too", "<3"],
      ],
      hello: [
        [11.4, "Dear friend,"],
        [15.7, "Thanks for all"],
        [18.4, "the good"],
        [21.1, "talks we had"],
        [23.8, "this year. We"],
        [26.5, "kept thinking about"],
        [29.2, "what we could build"],
        [31.9, "if we brought a room"],
        [34.6, "full of builders to you."],
        [40.4, "Let's make 2027 the year", "we run an op together!"],
        [48.8, "Merry Christmas & a happy new year"],
        [52.3, "- the HACK//OPS crew"],
        [57.6, "P.S. next year these photos could be"],
        [63.1, "from your", "place", "<3"],
      ],
    },
    /* old auto-fitted letter, still used for languages without a `back` */
    letter: {
      thanks: p => [
        "This year more than 150 people came to our ops and built robots, games and some very cursed AI. None of that happens without partners like you.",
        `Thank you for making ${p.op || "it all"} real!`,
        "Merry Christmas & see you in 2027!",
        "@sign",
        "P.S. - the photos are from this year's ops. Every face in there says thanks too!"
      ],
      hello: p => [
        "HACK//OPS runs hackathons in and around Karlsruhe: a room full of builders and real prototypes by the end. In 2026 that was 5 ops and 150+ people.",
        `We'd love to build one with ${p.org || "you"} next year.`,
        "Merry Christmas & a happy new year!",
        "@sign",
        "P.S. - team@hackops.tech is the fastest way to reach us."
      ]
    },
    address: p => ({ to: p.to || "Someone wonderful", org: p.org || "Somewhere warm, hopefully", line3: "24, December", line4: "2026" }),
    stamp: { thanks: ["PARTNER · 2026", "THANK YOU"], hello: ["CO-HOST WANTED", "OP 2027"] },
  },
  de: {
    title: "Eine Karte von HACK//OPS",
    plug: "einstecken",
    turn: "Baum ziehen oder antippen, um ihn umzudrehen",
    ornament: "Eine Weihnachtsbaum-Platine. Enter steckt sie ein, danach dreht Enter sie um.",
    hint: "Karte ziehen oder antippen, um sie umzudrehen",
    label: "Weihnachtskarte. Enter dreht sie um.",
    wish: "Das HACK//OPS Team wünscht euch",
    banner: "Frohe Weihnachten!",
    greeting: p => `Hallo ${p.to || "ihr Lieben"},`,
    sign: p => (p.from ? `- ${p.from} & eure HACK//OPS Crew` : "- eure HACK//OPS Crew"),
    letter: {
      thanks: p => [
        "Dieses Jahr kamen über 150 Leute zu unseren Ops und haben Roboter, Games und ziemlich verfluchte KI gebaut. Ohne Partner wie euch geht das alles nicht.",
        p.op ? `Danke, dass ihr ${p.op} möglich gemacht habt!` : "Danke, dass ihr das möglich gemacht habt!",
        "Frohe Weihnachten & bis 2027!",
        "@sign",
        "P.S. - die Fotos sind von unseren Ops dieses Jahr. Jedes Gesicht darauf sagt auch Danke!"
      ],
      hello: p => [
        "HACK//OPS macht Hackathons in und um Karlsruhe: ein Raum voller Leute, die bauen, und am Ende echte Prototypen. 2026 waren das 5 Ops und über 150 Leute.",
        p.org ? `Nächstes Jahr würden wir gern eins mit ${p.org} bauen.` : "Nächstes Jahr würden wir gern eins mit euch bauen.",
        "Frohe Weihnachten & einen guten Rutsch!",
        "@sign",
        "P.S. - am schnellsten erreicht ihr uns unter team@hackops.tech."
      ]
    },
    address: p => ({ to: p.to || "Jemand Wunderbares", org: p.org || "Hoffentlich im Warmen", line3: "24, Dezember", line4: "2026" }),
    stamp: { thanks: ["PARTNER · 2026", "DANKE"], hello: ["CO-HOST GESUCHT", "OP 2027"] },
  }
};
