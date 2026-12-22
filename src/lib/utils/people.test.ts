import { describe, expect, it } from "vitest";
import { hasPerson, mainAuthor, splitNames } from "./people";

describe("splitNames", () => {
  it("separates people joined by commas, semicolons, & and 'and'", () => {
    expect(splitNames("Neil Gaiman, Terry Pratchett")).toEqual(["Neil Gaiman", "Terry Pratchett"]);
    expect(splitNames("Kate Reading & Michael Kramer")).toEqual(["Kate Reading", "Michael Kramer"]);
    expect(splitNames("Ann Lee; Bo Diaz and Cy Young")).toEqual(["Ann Lee", "Bo Diaz", "Cy Young"]);
  });

  it("keeps commas that belong to one name", () => {
    expect(splitNames("Weir, Andy")).toEqual(["Weir, Andy"]);
    expect(splitNames("John Smith, Jr., Ann Lee")).toEqual(["John Smith, Jr.", "Ann Lee"]);
  });

  it("doesn't split names that merely contain 'and'", () => {
    expect(splitNames("Alexandra Sandler")).toEqual(["Alexandra Sandler"]);
  });

  it("drops repeats and handles empty fields", () => {
    expect(splitNames("Ann Lee, ann lee")).toHaveLength(1);
    expect(splitNames(null)).toEqual([]);
  });
});

describe("hasPerson", () => {
  it("matches whole names only", () => {
    expect(hasPerson("Kate Reading & Michael Kramer", "michael kramer")).toBe(true);
    expect(hasPerson("Kate Reading", "Kate")).toBe(false);
  });
});

describe("mainAuthor", () => {
  it("leaves out translators and co-authors", () => {
    expect(mainAuthor("Leo Tolstoy, Louise Maude - translator & Aylmer Maude - translator")).toBe("Leo Tolstoy");
    expect(mainAuthor("Weir, Andy")).toBe("Weir, Andy");
    expect(mainAuthor("")).toBe("");
  });
});
