import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const h = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const {
  parseCSV: csv,
  computeStock: scan,
  rsiArr,
} = runInNewContext(
  h.slice(h.indexOf("const r2"), h.indexOf("function sampleData")) +
    ";({parseCSV,computeStock,rsiArr})",
);
const rows = (n, step = 0) =>
  Array.from({ length: n }, (_, i) => ({ close: 100 + i * step }));
test("constant prices stay neutral", () => {
  let s = scan("X", rows(225));
  assert.equal(s.rsi, 50);
  assert.equal(s.signal, "HOLD");
  assert.equal(s.score, 0);
  assert.equal(s.st, "Neutral");
  assert.equal(s.lt, "Mixed");
});
test("true close beats prev close or last", () =>
  assert.equal(
    csv("Symbol,Date,Prev Close,LTP,Close\nABC,2026-01-01,99,100,101").ABC[0]
      .close,
    101,
  ));
test("never treat previous close as close", () =>
  assert.equal(csv("Symbol,Date,Prev Close\nABC,2026-01-01,99").__bad, 1));
test("UDiFF equity headers, reject futures and other series", () => {
  let m = csv(
    "TckrSymb,TradDt,ClsPric,SctySrs,TtlTradgVol\nABC,2026-01-01,110,EQ,420\nABC,2026-01-02,80,BE,700",
  );
  assert.equal(m.ABC.length, 1);
  assert.equal(m.ABC[0].volume, 420);
});
test("quoted prices, Indian grouping and month names", () =>
  assert.equal(
    csv(
      'SYMBOL,DATE1,CLOSE_PRICE,TTL_TRD_QNTY\n"ABC","09-Jan-2026","1,210.25","1,23,000"',
    ).ABC[0].volume,
    123000,
  ));
test("no silent column shifts", () =>
  assert.equal(csv("symbol,date,close\nX,01-01-2026,1,099").__bad, 1));
test("multiple files with different layouts", () =>
  assert.equal(
    csv(
      "symbol,date,close\nA,1/1/2026,101\nDate;Symbol;Close\n02/01/2026;A;102",
    ).A.length,
    2,
  ));
test("reject impossible high and negative volume", () =>
  assert.equal(
    csv(
      "symbol,date,high,close,volume\nX,01-01-2026,2,5,10\nX,02-01-2026,9,5,-1",
    ).__bad,
    2,
  ));
test("MACD warmup and moving average boundaries", () => {
  assert.equal(scan("s", rows(33, 1)).macd_hist, null);
  assert.equal(scan("s", rows(34, 1)).macd_hist, 0);
  assert.equal(scan("s", rows(50, 1)).sma50, 124.5);
  assert.equal(scan("s", rows(199)).sma200, null);
});
test("RSI extremes and Wilder example", () => {
  assert.equal(scan("s", rows(30, 1)).rsi, 100);
  assert.equal(scan("s", rows(30, -1)).rsi, 0);
  assert.equal(
    rsiArr(
      [
        44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08,
        45.89, 46.03, 45.61, 46.28, 46.28,
      ],
      14,
    )[14].toFixed(2),
    "70.46",
  );
});
test("missing vs zero activity", () => {
  let r = rows(21).map((x) => ({ ...x, volume: 10 }));
  r[20].volume = 0;
  assert.equal(scan("x", r).vol_ratio, 0);
  r[1].volume = null;
  assert.equal(scan("x", r).vol_ratio, null);
});
test("history too short", () => assert.ok(scan("s", rows(19)).error));
test("single-symbol NSE historical data keeps the actual close", () => {
  const parsed = csv(
    'Date,Series,OPEN,HIGH,LOW,PREV. CLOSE,LTP,close,VOLUME\n03-Mar-2026,EQ,120,127,115,119,126,125,"42,100"',
    "demo",
  );
  assert.equal(parsed.DEMO[0].close, 125);
  assert.equal(parsed.DEMO[0].volume, 42100);
});
test("seeded histories match independent averages and MACD", () => {
  let seed = 45;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
  const ema = (x, n) => {
    let a = [mean(x.slice(0, n))];
    for (let v of x.slice(n)) a.push(a.at(-1) + (2 * (v - a.at(-1))) / (n + 1));
    return a;
  };
  for (let i = 0; i < 200; i++) {
    const x = Array.from({ length: 40 + i }, () => 10 + random() * 100);
    const s = scan(
      "DEMO",
      x.map((close) => ({ close })),
    );
    const fast = ema(x, 12),
      line = ema(x, 26).map((v, k) => fast[k + 14] - v);
    assert.ok(Math.abs(s.sma20 - mean(x.slice(-20))) <= 0.005001);
    assert.ok(
      Math.abs(s.macd_hist - (line.at(-1) - ema(line, 9).at(-1))) <= 0.000501,
    );
    assert.equal(s.score, s.bulls.length - s.bears.length);
  }
});
