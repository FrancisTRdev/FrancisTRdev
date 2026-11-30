const fs = require("fs");

const USERNAME = "francistrdev";
const COUNT = 3;
const README_PATH = "README.md";
const MAX_TITLE_LENGTH = 62;

const PLACEHOLDER =
  "https://raw.githubusercontent.com/github/explore/main/topics/devto/devto.png";

/**
 * Returns the best available image for an article.
 * Handles normal articles, video posts, and image-less posts.
 */
function getArticleImage(article) {
  return (
    article.cover_image ||
    article.social_image ||
    article.main_image ||
    PLACEHOLDER
  );
}

/**
 * Resizes DEV.to-generated images.
 */
function imageUrl(url) {
  if (!url) {
    return PLACEHOLDER;
  }

  return url.replace(
    /width=\d+,height=\d+/,
    "width=600,height=300"
  );
}

/**
 * Escapes values before inserting into HTML.
 */
function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Truncates long titles.
 */
function truncateTitle(title, maxLength = MAX_TITLE_LENGTH) {
  const normalizedTitle = String(title || "").trim();

  if (normalizedTitle.length <= maxLength) {
    return normalizedTitle;
  }

  const shortenedTitle = normalizedTitle.slice(
    0,
    maxLength - 1
  );

  const lastSpace = shortenedTitle.lastIndexOf(" ");

  if (lastSpace >= Math.floor(maxLength * 0.65)) {
    return `${shortenedTitle
      .slice(0, lastSpace)
      .trimEnd()}…`;
  }

  return `${shortenedTitle.trimEnd()}…`;
}

/**
 * Converts an article into safe display values.
 */
function formatArticle(article) {
  const bestImage = getArticleImage(article);

  return {
    url: escapeHtml(article.url),
    image: escapeHtml(imageUrl(bestImage)),
    fullTitle: escapeHtml(article.title),
    displayTitle: escapeHtml(
      truncateTitle(article.title)
    ),
    publishDate: escapeHtml(
      article.readable_publish_date
    ),
    readingTime:
      Number(article.reading_time_minutes) || 0,
    reactions:
      Number(article.public_reactions_count) || 0,
    comments:
      Number(article.comments_count) || 0,
  };
}

/**
 * Creates a GitHub-compatible article table.
 */
function buildArticleTable(articles) {
  const formattedArticles =
    articles.map(formatArticle);

  const imageCells = formattedArticles
    .map(
      (article) => `
<td align="center" valign="middle" width="33%">
  <a href="${article.url}">
    <img
      src="${article.image}"
      alt="${article.fullTitle}"
      width="100%"
    />
  </a>
</td>`.trim()
    )
    .join("\n");

  const titleCells = formattedArticles
    .map(
      (article) => `
<td align="center" valign="top" width="33%" height="72">
  <strong>
    <a
      href="${article.url}"
      title="${article.fullTitle}"
    >
      ${article.displayTitle}
    </a>
  </strong>
</td>`.trim()
    )
    .join("\n");

  const detailCells = formattedArticles
    .map(
      (article) => `
<td align="center" valign="middle" width="33%" height="32">
  <sub>
    📅 ${article.publishDate}
    &nbsp;•&nbsp;
    ⏱️ ${article.readingTime} min read
  </sub>
</td>`.trim()
    )
    .join("\n");

  const engagementCells = formattedArticles
    .map(
      (article) => `
<td align="center" valign="middle" width="33%" height="32">
  <sub>
    ❤️ ${article.reactions}
    &nbsp;•&nbsp;
    💬 ${article.comments}
  </sub>
</td>`.trim()
    )
    .join("\n");

  return [
    '<table width="100%" cellpadding="10" cellspacing="0">',
    "<tr>",
    imageCells,
    "</tr>",
    "<tr>",
    titleCells,
    "</tr>",
    "<tr>",
    detailCells,
    "</tr>",
    "<tr>",
    engagementCells,
    "</tr>",
    "</table>",
  ].join("\n");
}

/**
 * Fetches latest DEV.to articles.
 */
async function fetchArticles() {
  const apiUrl =
    `https://dev.to/api/articles?username=${encodeURIComponent(
      USERNAME
    )}&per_page=${COUNT}`;

  const response = await fetch(apiUrl, {
    headers: {
      Accept:
        "application/vnd.forem.api-v1+json",
      "User-Agent":
        `${USERNAME}-github-readme`,
    },
  });

  if (!response.ok) {
    throw new Error(
      `DEV.to API request failed: ${response.status} ${response.statusText}`
    );
  }

  return response.json();
}

/**
 * Updates README.md
 */
async function updateReadme() {
  const articles = await fetchArticles();

  if (
    !Array.isArray(articles) ||
    articles.length === 0
  ) {
    console.log(
      "No articles found. README unchanged."
    );
    return;
  }

  const selectedArticles =
    articles.slice(0, COUNT);

  const articleTable =
    buildArticleTable(selectedArticles);

  const articleSection = [
    "<!-- ARTICLES:START -->",
    articleTable,
    '<p align="right">',
    `<a href="https://dev.to/${USERNAME}"><strong>View all articles on DEV.to →</strong></a>`,
    "</p>",
    "<!-- ARTICLES:END -->",
  ].join("\n");

  if (!fs.existsSync(README_PATH)) {
    throw new Error(
      `${README_PATH} was not found.`
    );
  }

  const readme = fs.readFileSync(
    README_PATH,
    "utf8"
  );

  const markerPattern =
    /<!-- ARTICLES:START -->[\s\S]*?<!-- ARTICLES:END -->/;

  if (!markerPattern.test(readme)) {
    throw new Error(
      [
        "Article markers not found in README.md.",
        "",
        "Add:",
        "<!-- ARTICLES:START -->",
        "<!-- ARTICLES:END -->",
      ].join("\n")
    );
  }

  const updatedReadme = readme.replace(
    markerPattern,
    articleSection
  );

  if (updatedReadme === readme) {
    console.log(
      "No changes detected. README unchanged."
    );
    return;
  }

  fs.writeFileSync(
    README_PATH,
    updatedReadme,
    "utf8"
  );

  console.log(
    `✅ Updated README with ${selectedArticles.length} article(s).`
  );
}

updateReadme().catch((error) => {
  console.error(
    "❌ Failed to update README"
  );
  console.error(error);
  process.exit(1);
});
