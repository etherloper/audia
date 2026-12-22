/**
 * Author and narrator fields can name several people in one string, e.g.
 * "Neil Gaiman & Terry Pratchett". A comma may also belong to a single name
 * ("Weir, Andy", "John Smith, Jr."), so a one-word part stays with the name before it.
 */
export function splitNames(text: string | null | undefined): string[] {
  if (!text) return [];
  const names: string[] = [];
  for (const group of text.split(/;|\s+&\s+|\s+and\s+/i)) {
    let current = "";
    for (const part of group.split(",").map((p) => p.trim()).filter(Boolean)) {
      if (current && !part.includes(" ")) current += `, ${part}`;
      else {
        if (current) names.push(current);
        current = part;
      }
    }
    if (current) names.push(current);
  }
  return [...new Map(names.map((n) => [n.toLocaleLowerCase(), n])).values()];
}

/** The first author, leaving out translators and other helpers credited as "Name - translator". */
export function mainAuthor(text: string | null | undefined): string {
  const names = splitNames(text);
  return names.find((n) => !/\s-\s/.test(n)) ?? names[0] ?? "";
}

/** Is `name` one of the people in the field (ignoring case)? */
export function hasPerson(text: string | null | undefined, name: string): boolean {
  const target = name.toLocaleLowerCase();
  return splitNames(text).some((n) => n.toLocaleLowerCase() === target);
}
