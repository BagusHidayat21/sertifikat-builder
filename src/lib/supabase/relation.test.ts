import { describe, expect, it } from "vitest";
import { asRecord, pickRelation, relationCount, relationString } from "./relation";

describe("supabase relation helpers", () => {
  it("asRecord narrows plain objects and rejects primitives/arrays/null", () => {
    expect(asRecord({ id: "1" })).toEqual({ id: "1" });
    expect(asRecord(null)).toBeNull();
    expect(asRecord(undefined)).toBeNull();
    expect(asRecord("abc")).toBeNull();
    expect(asRecord([{ id: "1" }])).toBeNull();
  });

  it("pickRelation unpacks single object or first element of PostgREST array", () => {
    expect(pickRelation({ name: "Org A" })).toEqual({ name: "Org A" });
    expect(pickRelation([{ name: "Org B" }, { name: "Org C" }])).toEqual({ name: "Org B" });
    expect(pickRelation([])).toBeNull();
    expect(pickRelation(null)).toBeNull();
  });

  it("relationString reads string fields safely", () => {
    expect(relationString({ name: "Acme", count: 5 }, "name")).toBe("Acme");
    expect(relationString([{ slug: "acme" }], "slug")).toBe("acme");
    expect(relationString({ count: 5 }, "count")).toBeNull();
    expect(relationString(null, "name")).toBeNull();
  });

  it("relationCount reads PostgREST count aggregates", () => {
    expect(relationCount([{ count: 12 }])).toBe(12);
    expect(relationCount({ count: 3 })).toBe(3);
    expect(relationCount([{ count: "12" }])).toBe(0);
    expect(relationCount(null)).toBe(0);
  });
});
