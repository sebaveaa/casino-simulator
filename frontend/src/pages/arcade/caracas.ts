import { at, B, box, cloud, group, K, line, oval, path, R, sin, W } from "./ink";

// A single horizontal street edge keeps the city aligned with all six lanes.
function avila(t: number) {
  box(0, 0, 1200, 580, "#74dfff");
  oval(335, 69, 59, 59, "#fff49b");
  const wind = sin(t * 0.18) * 26;
  cloud(91 + wind, 60, 1.07);
  cloud(378 + wind, 79, 0.7);
  cloud(810 + wind, 48, 1.3);
  cloud(1110 + wind, 39, 0.8);
  // Rounded glass observation tower of the Hotel Humboldt.
  group(572, 57, 1, 0, () => {
    line("M2 -43v-11", K, 2);
    box(-12, -42, 24, 44, "#345779", 5, K, 2);
    for (let j = 0; j < 5; j++) line(`M-11 ${-37 + j * 7}q12 4 22 0`, B, 3);
    line("M-7 -38v33", W, 3);
    oval(0, -43, 16, 5, W, K, 2);
  });
  path(
    "M-6 113L87 83L148 99L221 78L267 105L376 66L411 76L467 56L502 63L558 46L606 50L659 30L694 39L706 33L815 73L895 48L944 55L1037 24L1090 38L1117 29L1206 47V250H-6Z",
    "#48c99c",
    "#225370",
    3,
  );
  path(
    "M0 126L86 84L64 129L207 87L168 154L374 70L339 118L471 58L421 116L559 49L530 91L657 32L617 97L707 37L780 84L896 50L879 70L1035 27L1002 64L1115 33L1097 68L1200 47V248H0Z",
    "#188b88",
    null,
  );
  path("M0 141L293 123L383 96L422 116L592 75L657 96L758 65L959 98L1200 61V260H0Z", "#22617a", null);
}

function gondolas(t: number) {
  line("M-70 38L648 -6", K, 3);
  for (let i = 0; i < 2; i++) {
    const x = ((t * 31 + i * 359) % 718) - 70;
    group(x, 38 - ((x + 70) * 44) / 718, 1, sin(t * 2.9 + i) * 0.055, () => {
      line("M-6 0h12M0 0v12", K, 4);
      box(-20, 11, 40, 31, R, 10, K);
      box(-17, 15, 34, 16, "#414670", 5, K, 2);
      line("M-8 18l-5 9M-2 18l-5 9", "#99eeff", 2);
      line("M5 16v14", K, 3);
      line("M-12 36h10", W, 2);
    });
  }
}

function centralTower(x: number, y: number) {
  group(x, y, 1, 0, () => {
    path("M0 0L37 -6L53 0V103L36 111L0 118Z", "#4c5aa4", K, 3);
    path("M37 -4L50 1V99L37 108Z", "#27335f", null);
    for (let i = 0; i < 13; i++) line(`M3 ${5 + i * 7}l31 -5`, "#89cfff", 2);
    line("M5 3v98M34 -2v94", W, 3);
    for (let i = 0; i < 3; i++) line(`M-3 ${18 + i * 30}l41 -6l15 6`, K, 5);
    path("M-1 0L37 -6L53 0L17 5Z", W, K, 2);
  });
}

export function skyline(t: number) {
  avila(t);
  gondolas(t);
  centralTower(118, 93);
  centralTower(185, 80);
  // Low ceramic facades, dark glass and pale roofs keep the skyline quiet.
  const facade = ["#c1c8dc", "#eee2cc", "#d3d8e6", "#f7ecd5"];
  for (let i = 0; i < 19; i++) {
    const x = i * 67 - 18;
    const h = at([61, 39, 27, 23, 44, 68, 51, 38, 26, 32, 56, 46, 31, 48, 43, 27, 65, 43, 77], i);
    const y = 179 - h;
    group(x, y, 1, 0, () => {
      box(0, 0, 68, h + 7, facade[i % 4], 2, "#253453", 3);
      box(53, 0, 13, h, "#7b8ba8");
      box(-1, -5, 70, 8, W, 2, "#253453", 2.5);
      if (i % 3 === 1) box(23, -13, 24, 8, "#a9b9d3", 2, "#253453", 2);
      for (let row = 10; row < h - 6; row += 16) {
        if (i % 4 === 0) box(6, row, 41, 8, "#415273", 1);
        else for (let j = 0; j < 3; j++) box(6 + j * 16, row, 10, 10, "#415273", 1);
      }
    });
  }
}
