import { describe, expect, it } from "vitest";
import { hasValidImageSignature, isAgeBetween } from "./validation";

const todayInManila = new Date("2026-11-27T04:00:00.000Z");

describe("isAgeBetween", () => {
  it("accepts a borrower on their eighteenth birthday", () => {
    expect(isAgeBetween("2008-11-27", 18, 100, todayInManila)).toBe(true);
  });

  it("rejects a borrower one day before their eighteenth birthday", () => {
    expect(isAgeBetween("2008-11-28", 18, 100, todayInManila)).toBe(false);
  });

  it("rejects invalid calendar dates and ages above the maximum", () => {
    expect(isAgeBetween("2008-02-31", 18, 100, todayInManila)).toBe(false);
    expect(isAgeBetween("1925-11-27", 18, 100, todayInManila)).toBe(false);
  });
});

describe("hasValidImageSignature", () => {
  it("recognizes JPEG and PNG signatures", () => {
    expect(hasValidImageSignature("image/jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(hasValidImageSignature("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
  });

  it("rejects mismatched or unsupported content", () => {
    expect(hasValidImageSignature("image/png", new Uint8Array([0xff, 0xd8, 0xff]))).toBe(false);
    expect(hasValidImageSignature("image/gif", new Uint8Array([0x47, 0x49, 0x46]))).toBe(false);
  });
});
