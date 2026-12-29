const fs = require("node:fs");
const path = require("node:path");
const cheerio = require("cheerio");
const TurndownService = require("turndown");
const { gfm } = require("turndown-plugin-gfm");

const GUIDES = [
  {
    id: "rby_mechanics_guide",
    title: "RBY Mechanics Guide",
    url: "https://www.smogon.com/rb/articles/rby_mechanics_guide",
    selector: "#body",
  },
  {
    id: "move_priority",
    title: "Move Priority",
    url: "https://www.smogon.com/rb/articles/move_priority",
    selector: "#body",
  },
  {
    id: "rb_ou_primer",
    title: "Red/Blue OverUsed Metagame Primer",
    url: "https://www.smogon.com/resources/competitive/rb/rb_ou_primer",
    selector: "#content_wrapper",
  },
  {
    id: "rby_trapping",
    title: "All About RBY Partial Trapping",
    url: "https://www.smogon.com/rb/articles/rby_trapping",
    selector: "#body",
  },
  {
    id: "rby_speed",
    title: "Everything About RBY Speed",
    url: "https://www.smogon.com/rb/articles/rby_speed",
    selector: "#body",
  },
];

const outputDir = process.argv[2] ||
  path.join(__dirname, "../data/gen1ou/text_corpus");
// Optional: directory containing <id>.html for offline conversion.
const htmlDir = process.argv[3];

const converter = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
});
converter.use(gfm);

async function extract(guide) {
  let html;
  if (htmlDir) {
    html = fs.readFileSync(path.join(htmlDir, guide.id + ".html"), "utf8");
  } else {
    const response = await fetch(guide.url, {
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${guide.url}`);
    }
    html = await response.text();
  }

  const $ = cheerio.load(html);
  const article = $(guide.selector).clone();

  if (
    article.length !== 1 ||
    article.find("h1").first().text().trim() !== guide.title
  ) {
    throw new Error(`No se encontró el artículo: ${guide.title}`);
  }

  article.find("#toc, .toc, script, style, input, button, form, iframe").remove();

  // In the speed and trapping guides, sprite icons in lists represent
  // Pokémon IDs. Preserve that information as text instead of images.
  article.find("img").each((_, el) => {
    const img = $(el);
    const src = img.attr("src") || "";
    const match = src.match(/\/xyicons\/([a-z0-9-]+)-[A-Z0-9]+\.png(?:\?.*)?$/);
    if (match && img.closest("li").length) {
      img.replaceWith(` ${match[1].replace(/-/g, "")} `);
    } else {
      img.remove();
    }
  });

  article.find("a").filter((_, el) =>
    /^back to (?:top|table of contents)\b/i.test($(el).text().trim())
  ).remove();

  article.find("a[href]").each((_, el) => {
    const link = $(el);
    const href = link.attr("href");
    if (href && !/^javascript:/i.test(href)) {
      link.attr("href", new URL(href, guide.url).href);
    }
  });

  const text = converter.turndown(article.html()).trim();
  const markdown = text + `\n\n---\n\nSource: ${guide.url}\n`;

  const file = path.join(outputDir, guide.id + ".md");
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(file, markdown, "utf8");

  const headings = article.find("h1, h2, h3, h4, h5, h6").length;
  const tables = article.find("table").length;
  console.log(`${file}: ${headings} encabezados, ${tables} tablas`);
}

async function main() {
  for (const guide of GUIDES) {
    await extract(guide);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
