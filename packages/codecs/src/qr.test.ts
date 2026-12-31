import { describe, expect, it } from "vitest";
import { qrSquares, qrSvg, wifiText } from "./qr.ts";

describe("QR code", () => {
  it("has the three corner marks and grows with the text", () => {
    const squares = qrSquares("https://example.com", "M")!;
    const corner = (x: number, y: number) => squares.slice(y, y + 7).map((row) => row.slice(x, x + 7).map(Number).join(""));
    const mark = ["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"];
    const end = squares.length - 7;
    expect([corner(0, 0), corner(end, 0), corner(0, end)]).toEqual([mark, mark, mark]);
    expect(qrSquares("x".repeat(500), "M")!.length).toBeGreaterThan(squares.length);
  });
  it("refuses what does not fit", () => {
    expect(qrSquares("", "L")).toBeUndefined();
    expect(qrSquares("x".repeat(2953), "L")).toBeDefined();
    expect(qrSquares("x".repeat(2954), "L")).toBeUndefined();
  });
  it("draws one shape for each run of dark squares", () => {
    expect(qrSvg([[true, true, false], [false, false, true]], { margin: 1, colour: "#111111", background: "#ffffff" })).toContain('d="M1 1h2v1h-2zM3 2h1v1h-1z"');
  });
  it("escapes the signs that would end a Wi-Fi name early", () => {
    expect(wifiText({ name: 'A;B"', password: "p:1\\", security: "WPA", hidden: true })).toBe('WIFI:T:WPA;S:A\\;B\\";P:p\\:1\\\\;H:true;;');
    expect(wifiText({ name: "Cafe", password: "x", security: "nopass", hidden: false })).toBe("WIFI:T:nopass;S:Cafe;;");
  });
});
