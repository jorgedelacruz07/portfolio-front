import process from "node:process";
import type { Plugin } from "vite";

import { type ResumeSection, resumeContentPath } from "../lib/resume-content.ts";

const source = "https://jorgedelacruz-resume.web.app/api/cv";

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const rows = (value: unknown) =>
  Array.isArray(value) ? value.map(record).filter((entry) => entry.enabled !== false) : [];

function entry(heading: unknown, metadata: unknown[], bullets?: unknown, skills?: unknown) {
  const title = text(heading);
  if (!title) return "";
  const details = metadata.map(text).filter(Boolean).join(" · ");
  const list = Array.isArray(bullets)
    ? bullets
        .map(text)
        .filter(Boolean)
        .map((line) => `- ${line}`)
        .join("\n")
    : "";
  const stack = text(skills);
  return [`### ${title}`, details, list, stack && `**Technical skills:** ${stack}`].filter(Boolean).join("\n\n");
}

type SectionFormatter = (section: Record<string, unknown>) => string;
const format: Record<string, SectionFormatter> = {
  summary: (section) => text(section.content),
  experience: (section) =>
    rows(section.items)
      .map((item) => entry(item.role, [item.company, item.period, item.location], item.bullets, item.skills))
      .filter(Boolean)
      .join("\n\n"),
  projects: (section) =>
    rows(section.items)
      .map((item) => entry(item.name, [item.subtitle, item.period, item.location], item.bullets, item.skills))
      .filter(Boolean)
      .join("\n\n"),
  skills: (section) =>
    rows(section.categories)
      .map((item) => entry(item.name, [item.skills]))
      .filter(Boolean)
      .join("\n\n"),
  education: (section) =>
    rows(section.items)
      .map((item) => entry(item.degree, [item.institution, item.period, item.location]))
      .filter(Boolean)
      .join("\n\n"),
  languages: (section) =>
    rows(section.items)
      .map((item) => entry(item.language, [item.proficiency]))
      .filter(Boolean)
      .join("\n\n"),
};

/** Project only visible CV sections. Personal data and PDF layout settings never enter this asset. */
export function publicResumeSections(payload: unknown): ResumeSection[] {
  const cv = record(payload);
  const order = Array.isArray(cv.sections_order) ? cv.sections_order.map(text) : [];
  return [...new Set(order)].flatMap((id) => {
    if (!Object.prototype.hasOwnProperty.call(format, id)) return [];
    const section = record(cv[id]);
    const title = text(section.title);
    if (section.enabled === false || !title) return [];
    const content = format[id](section);
    return content ? [{ id, title, content }] : [];
  });
}

async function fetchResumeContent() {
  const response = await globalThis.fetch(source, { signal: globalThis.AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Public resume returned HTTP ${response.status}.`);
  const sections = publicResumeSections(await response.json());
  if (sections.length === 0) throw new Error("Public resume has no readable sections.");
  return JSON.stringify(sections);
}

export function publicResumeAsset(): Plugin {
  return {
    name: "public-resume-content",
    configureServer(server) {
      server.middlewares.use(resumeContentPath, (_request, response) => {
        void fetchResumeContent().then(
          (content) => {
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(content);
          },
          () => {
            response.statusCode = 503;
            response.end();
          },
        );
      });
    },
    async generateBundle() {
      try {
        this.emitFile({ type: "asset", fileName: resumeContentPath.slice(1), source: await fetchResumeContent() });
      } catch {
        if (process.env.VITE_VERIFY_PROD_URL === "true") this.error("Could not build the public resume content.");
        this.warn("Could not build the public resume content. The Resume page will offer the PDF.");
      }
    },
  };
}
