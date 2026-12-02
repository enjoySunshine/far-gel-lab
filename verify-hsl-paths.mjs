import {hsl, rgb} from "d3-color";
import {interpolateHsl, interpolateHslLong} from "./src/index.js";

// 你给的两块板(五档), 注意 1/4 档的 40 是把原始值 40.5 向下取整得到的
const EXPECTED_LONG = [
  [173, 102, 31], [127, 189, 40], [51, 204, 102], [77, 172, 203], [119, 102, 204]
];
const EXPECTED_SHORT = [
  [173, 102, 31], [189, 40, 53], [204, 51, 153], [172, 77, 203], [119, 102, 204]
];
const TS = [0, 0.25, 0.5, 0.75, 1];

const longPath = interpolateHslLong("rgb(173,102,31)", "rgb(119,102,204)");
const shortPath = interpolateHsl("rgb(173,102,31)", "rgb(119,102,204)");

// 插值器 toString 时就做了 Math.round; 要拿浮点通道得直接在 HSL 空间线性插值后转 RGB
const a0 = hsl("rgb(173,102,31)"), b0 = hsl("rgb(119,102,204)");
function hslAt(t, hueStart, hueDelta) {
  return rgb(hsl(
    hueStart + t * hueDelta,
    a0.s + t * (b0.s - a0.s),
    a0.l + t * (b0.l - a0.l)
  ));
}
function rawChannels(t, long) {
  // 远路: 30 -> 250, 差 +220; 近路: hue() 把 +220 折成 -140
  const c = hslAt(t, 30, long ? 220 : -140);
  return [c.r, c.g, c.b]; // rgb() 的 r/g/b 保留浮点
}
const roundHalfUp = (x) => Math.round(x);                       // d3 官方: 40.5 -> 41
const roundHalfDown = (x) => Math.floor(x + 0.5 - 1e-9);        // 你的板: 40.5 -> 40

const longRaw = TS.map((t) => rawChannels(t, true));
const shortRaw = TS.map((t) => rawChannels(t, false));
const longUp = longRaw.map((c) => c.map(roundHalfUp));
const shortUp = shortRaw.map((c) => c.map(roundHalfUp));
const longDown = longRaw.map((c) => c.map(roundHalfDown));
const shortDown = shortRaw.map((c) => c.map(roundHalfDown));

const longHue = TS.map((t) => Math.round(hsl(rgb(longPath(t))).h));
const shortHue = TS.map((t) => Math.round(((hsl(rgb(shortPath(t))).h % 360) + 360) % 360));

let pass = 0, fail = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  ok ? pass++ : fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}\n      实际=${JSON.stringify(actual)}\n      期望=${JSON.stringify(expected)}`);
}

console.log("== 原始浮点通道(未舍入) ==");
console.log("远路:", longRaw.map((c) => c.map((v) => +v.toFixed(3))));
console.log("近路:", shortRaw.map((c) => c.map((v) => +v.toFixed(3))));

console.log("\n== 库默认 Math.round ==");
check("灯面五档", longUp, EXPECTED_LONG.map((c, i) => i === 1 ? [127, 189, 41] : c));
check("近路五档", shortUp, EXPECTED_SHORT.map((c, i) => i === 1 ? [189, 41, 53] : c));

console.log("\n== 向下取整(40.5 -> 40), 复现你给的两块板 ==");
check("灯面五档", longDown, EXPECTED_LONG);
check("近路五档", shortDown, EXPECTED_SHORT);

console.log("\n== 色相 ==");
check("灯面(远路)色相 30→250, 每档+110/2", longHue, [30, 85, 140, 195, 250]);
check("近路色相(反向绕, 每档-35)", shortHue, [30, 355, 320, 285, 250]);
check("中点两板色相差180", Math.abs(shortHue[2] - longHue[2]), 180);
check("远路两段各110, 总220", [140 - 30, 250 - 140, 250 - 30], [110, 110, 220]);

const L = Object.fromEntries(TS.map((t, i) => [t, EXPECTED_LONG[i]]));
const S = Object.fromEntries(TS.map((t, i) => [t, EXPECTED_SHORT[i]]));
const sum = (c) => c.reduce((a, b) => a + b, 0);

console.log("\n== 你写的算术(全部基于向下取整后的整数板) ==");
check("出发→终点 红少54", L[0][0] - L[1][0], 54);
check("出发→终点 蓝多173", L[1][2] - L[0][2], 173);
check("两头绿都是102", [L[0][1], L[1][1]], [102, 102]);
check("3/4 红绿对调(77<->172)", [L[0.75][0], L[0.75][1], S[0.75][0], S[0.75][1]], [77, 172, 172, 77]);
check("3/4 蓝都是203", [L[0.75][2], S[0.75][2]], [203, 203]);
check("3/4 红绿差95", L[0.75][1] - L[0.75][0], 95);
check("1/2 蓝差51", S[0.5][2] - L[0.5][2], 51);
check("1/2 红绿对调(51<->204)", [L[0.5][0], L[0.5][1], S[0.5][0], S[0.5][1]], [51, 204, 204, 51]);
check("1/4 红差62", S[0.25][0] - L[0.25][0], 62);
check("1/4 绿差149", L[0.25][1] - S[0.25][1], 149);
check("1/4 蓝差13", S[0.25][2] - L[0.25][2], 13);
check("正中灯面合计357", sum(L[0.5]), 357);
check("正中近路合计408", sum(S[0.5]), 408);
check("合计差51", sum(S[0.5]) - sum(L[0.5]), 51);
check("3/4 两板合计都是452", [sum(L[0.75]), sum(S[0.75])], [452, 452]);
check("末档蓝增量都是1", [L[1][2] - L[0.75][2], S[1][2] - S[0.75][2]], [1, 1]);

console.log(`\n${fail === 0 ? `全部 ${pass} 项通过` : `${pass} 通过 / ${fail} 未通过`}`);
process.exit(fail ? 1 : 0);
