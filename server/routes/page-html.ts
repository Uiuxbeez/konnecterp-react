import { readFile } from "node:fs/promises";
import { Router } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { pages } from "../db/schema";
import { pagePath } from "../../shared/templates";

export const pageHtmlRouter = Router();

export function renderPageHead(html: string, title: string, description: string) {
  const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  if (title) {
    html = html.replace(/<title>[^<]*<\/title>/i, () => `<title>${escape(title)}</title>`);
  }
  return html.replace(/(<meta (?:name|property)="(description|og:title|og:description|twitter:title|twitter:description)" content=")[^"]*(")/gi,
    (tag, start, key, end) => {
      const value = key.endsWith(":title") ? title : description;
      return value ? start + escape(value) + end : tag;
    });
}

pageHtmlRouter.get(/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$/, async (req, res, next) => {
  if (/^\/(api|uploads|assets|images)(\/|$)/.test(req.path)) return next();
  const pathname = req.path.replace(/\/$/, "") || "/";
  const slug = pathname.split("/").pop() || "home";
  const html = await readFile("dist/index.html", "utf8");
  const [page] = await db.select({ template: pages.template, title: pages.metaTitle, description: pages.metaDescription })
    .from(pages).where(eq(pages.slug, slug));
  res.set("Cache-Control", "no-cache").type("html").send(page && pagePath(page.template, slug) === pathname
    ? renderPageHead(html, page.title || "", page.description || "")
    : html);
});
