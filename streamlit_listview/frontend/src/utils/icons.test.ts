import { describe, expect, it } from "vitest";
import { cssUrl, reuseIcons } from "./icons";

const table = { kind: "material", value: "table" } as const;
const logo = {
  kind: "image",
  value: "data:image/svg+xml;base64,AA==",
} as const;

describe("reuseIcons", () => {
  it("turns a payload icon into what the row draws", () => {
    expect(reuseIcons({}, { t: table, l: logo })).toEqual({
      t: { kind: "material", content: "table", style: undefined },
      l: {
        kind: "image",
        content: "",
        style: { backgroundImage: 'url("data:image/svg+xml;base64,AA==")' },
      },
    });
  });

  it("keeps every object while the keys stay, whatever their order", () => {
    const prev = reuseIcons({}, { t: table, l: logo });
    expect(reuseIcons(prev, { l: { ...logo }, t: { ...table } })).toBe(prev);
  });

  it("keeps the other icons when one comes or goes", () => {
    const prev = reuseIcons({}, { t: table, l: logo });
    const fewer = reuseIcons(prev, { t: { ...table } });
    expect(Object.keys(fewer)).toEqual(["t"]);
    expect(fewer["t"]).toBe(prev["t"]);
    expect(reuseIcons(fewer, { t: table, l: logo })["t"]).toBe(prev["t"]);
  });

  it("draws the new icon when another one takes its place", () => {
    const prev = reuseIcons({}, { t: table });
    expect(Object.keys(reuseIcons(prev, { l: logo }))).toEqual(["l"]);
  });
});

describe("cssUrl", () => {
  it("keeps an address inside its url()", () => {
    expect(cssUrl('https://x/a"), url("https://y\\\n')).toBe(
      'url("https://x/a\\22 ), url(\\22 https://y\\5c \\a ")',
    );
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "file:///c:/a.png"])(
    "refuses %s",
    (address) => {
      expect(cssUrl(address)).toBe('url("#")');
    },
  );
});
