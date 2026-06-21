export type PostTableOfContentsItem = {
  id: string;
  level: 1 | 2;
  number: string;
  title: string;
};

const POST_HEADING_PATTERN = /<h([12])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi;

function escapeHtmlAttribute(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function decodeTextEntity(entity: string) {
  const normalizedEntity = entity.toLowerCase();

  if (normalizedEntity === "amp") {
    return "&";
  }

  if (normalizedEntity === "lt") {
    return "<";
  }

  if (normalizedEntity === "gt") {
    return ">";
  }

  if (normalizedEntity === "quot") {
    return "\"";
  }

  if (normalizedEntity === "apos") {
    return "'";
  }

  if (normalizedEntity === "nbsp") {
    return " ";
  }

  if (normalizedEntity.startsWith("#x")) {
    const codePoint = Number.parseInt(normalizedEntity.slice(2), 16);

    return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : "";
  }

  if (normalizedEntity.startsWith("#")) {
    const codePoint = Number.parseInt(normalizedEntity.slice(1), 10);

    return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : "";
  }

  return `&${entity};`;
}

function getHeadingText(html: string) {
  return html
    .replace(/&amp;(nbsp|#160|#x0*a0);/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&([a-zA-Z]+|#[0-9]+|#x[0-9a-fA-F]+);/g, (_match, entity: string) => (
      decodeTextEntity(entity)
    ))
    .replace(/\s+/g, " ")
    .trim();
}

function getPostHeadingId(idPrefix: string, headingIndex: number) {
  return `${idPrefix}-${headingIndex}`;
}

export function buildPostTableOfContents(
  html: string,
  idPrefix: string,
): PostTableOfContentsItem[] {
  const items: PostTableOfContentsItem[] = [];
  let h1Counter = 0;
  let h2Counter = 0;

  for (const match of html.matchAll(POST_HEADING_PATTERN)) {
    const level = Number(match[1]) as 1 | 2;
    const title = getHeadingText(match[3] ?? "");

    if (!title) {
      continue;
    }

    if (level === 1) {
      h1Counter += 1;
      h2Counter = 0;
      items.push({
        id: getPostHeadingId(idPrefix, items.length + 1),
        level,
        number: `${h1Counter}.`,
        title,
      });
      continue;
    }

    if (h1Counter === 0) {
      h1Counter = 1;
    }

    h2Counter += 1;
    items.push({
      id: getPostHeadingId(idPrefix, items.length + 1),
      level,
      number: `${h1Counter}.${h2Counter}.`,
      title,
    });
  }

  return items;
}

export function addPostHeadingIds(html: string, idPrefix: string) {
  let headingIndex = 0;

  return html.replace(
    POST_HEADING_PATTERN,
    (match, level: string, rawAttributes: string | undefined, content: string) => {
      const title = getHeadingText(content);

      if (!title) {
        return match;
      }

      headingIndex += 1;

      const id = escapeHtmlAttribute(getPostHeadingId(idPrefix, headingIndex));
      const attributesWithoutId = (rawAttributes ?? "").replace(/\s+id=(?:"[^"]*"|'[^']*'|[^\s>]*)/i, "");

      return `<h${level}${attributesWithoutId} id="${id}">${content}</h${level}>`;
    },
  );
}
