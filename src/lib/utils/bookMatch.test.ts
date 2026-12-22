import { describe, expect, it } from "vitest";
import { authorScore, cleanTitle, mainTitle, matchBook, narratorFromText, titleScore } from "./bookMatch";

describe("cleanTitle", () => {
  it("removes what files and shops add", () => {
    expect(cleanTitle("Project Hail Mary (Unabridged)")).toBe("Project Hail Mary");
    expect(cleanTitle("01 - The Final Empire [64k]")).toBe("The Final Empire");
    expect(cleanTitle("Mistborn, Book 1")).toBe("Mistborn");
  });

  it("keeps numbers that are the title", () => {
    expect(cleanTitle("1984")).toBe("1984");
    expect(cleanTitle("11/22/63")).toBe("11/22/63");
  });
});

describe("titleScore", () => {
  it("ignores articles, accents, case and a one-sided subtitle", () => {
    expect(titleScore("The Hobbit", "hobbit")).toBe(1);
    expect(titleScore("Sapiens", "Sapiens: A Brief History of Humankind")).toBeGreaterThanOrEqual(0.95);
    expect(titleScore("The Final Empire", "Mistborn: The Final Empire")).toBeGreaterThanOrEqual(0.95);
  });

  it("tells books in the same series apart", () => {
    expect(titleScore("Mistborn: The Final Empire", "Mistborn: The Well of Ascension")).toBeLessThan(0.6);
    expect(titleScore("Dune", "Dune Messiah")).toBeLessThan(0.95);
    expect(titleScore("Stormlight: The Way of Kings", "Stormlight: The Words of Kings")).toBeLessThan(0.95);
    expect(titleScore("Holmes: The Complete Short Stories 1", "Holmes: The Complete Short Stories 2")).toBeLessThan(0.95);
  });

  it("accepts a subtitle reworded for another country", () => {
    expect(
      titleScore("Revolutionary Spring: Fighting for a New World 1848-1849", "Revolutionary Spring: Europe Aflame and the Fight for a New World, 1848-1849 (Unabridged)"),
    ).toBeGreaterThanOrEqual(0.95);
  });
});

describe("authorScore", () => {
  it("copes with name order, initials and co-authors", () => {
    expect(authorScore("Weir, Andy", "Andy Weir")).toBe(1);
    expect(authorScore("J.R.R. Tolkien", "J. R. R. Tolkien & Christopher Tolkien")).toBe(1);
    expect(authorScore("Andy Weir", "Hugh Howey")).toBe(0);
  });
});

describe("matchBook", () => {
  const wanted = { title: "Project Hail Mary", author: "Andy Weir" };
  it("is certain only when title and author both agree", () => {
    expect(matchBook(wanted, { title: "Project Hail Mary (Unabridged)", author: "Andy Weir" }).certain).toBe(true);
    expect(matchBook(wanted, { title: "Project Hail Mary", author: "Someone Else" }).certain).toBe(false);
    expect(matchBook({ title: "Project Hail Mary", author: "Unknown" }, { title: "Project Hail Mary", author: "Andy Weir" }).certain).toBe(false);
  });

  it("drops unrelated books", () => {
    expect(matchBook(wanted, { title: "The Apollo Murders", author: "Chris Hadfield" }).plausible).toBe(false);
  });
});

describe("narratorFromText", () => {
  it("finds a named narrator", () => {
    expect(narratorFromText("This Penguin Classic is narrated by Mark Gatiss, who also wrote it.")).toBe("Mark Gatiss");
    expect(narratorFromText("Read by Samuel L. Jackson. When a ship is lost…")).toBe("Samuel L. Jackson");
  });

  it("ignores text that doesn't name one", () => {
    expect(narratorFromText("Read by millions around the world.")).toBeNull();
    expect(narratorFromText(null)).toBeNull();
  });
});

describe("mainTitle", () => {
  it("drops the subtitle", () => {
    expect(mainTitle("Revolutionary Spring: Fighting for a New World 1848-1849")).toBe("Revolutionary Spring");
    expect(mainTitle("Crime and Punishment : The New Translation")).toBe("Crime and Punishment");
  });

  it("is null without one", () => {
    expect(mainTitle("Nineteen Eighty-Four")).toBeNull();
  });
});
