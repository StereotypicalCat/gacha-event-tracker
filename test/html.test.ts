import { describe, expect, test } from "bun:test";
import { scanDocument } from "../src/ingest/html.ts";

describe("scanDocument table row reading", () => {
  test("reads rows that omit optional closing </tr> tags before the next <tr> or end of table", () => {
    const html = `
      <table class="a-table">
        <tr><th>Events</th><th>Details</th></tr>
        <tr><td>Burned to Cinders</td><td>Availability: December 14, 2026 - January 24, 2027</td>
        <tr><td>The Resurrection Mystery</td><td>Availability: December 14, 2026 - January 24, 2027</td>
      </table>`;

    const nodes = scanDocument(html);
    expect(nodes).toEqual([
      {
        kind: "table",
        headers: ["Events", "Details"],
        pairs: [],
        rows: [
          ["Events", "Details"],
          ["Burned to Cinders", "Availability: December 14, 2026 - January 24, 2027"],
          ["The Resurrection Mystery", "Availability: December 14, 2026 - January 24, 2027"],
        ],
      },
    ]);
  });

  test("does not swallow a subsequent closed </tr> row into a preceding unclosed <tr>", () => {
    const html = `
      <table>
        <tr><td>First unclosed</td><td>A</td>
        <tr><td>Second closed</td><td>B</td></tr>
      </table>`;

    const nodes = scanDocument(html);
    expect(nodes[0]).toEqual({
      kind: "table",
      headers: [],
      pairs: [],
      rows: [
        ["First unclosed", "A"],
        ["Second closed", "B"],
      ],
    });
  });
});
