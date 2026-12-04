export const resumeContentPath = "/resume-content.json";

export type ResumeSection = {
  id: string;
  title: string;
  content: string;
};

export async function loadResumeContent(signal: AbortSignal): Promise<ResumeSection[]> {
  const response = await fetch(resumeContentPath, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("The web resume could not be loaded.");
  const sections = await response.json();
  if (
    !Array.isArray(sections) ||
    sections.length === 0 ||
    !sections.every(
      (section) =>
        section &&
        typeof section.id === "string" &&
        typeof section.title === "string" &&
        typeof section.content === "string",
    )
  ) {
    throw new Error("The web resume is unavailable.");
  }
  return sections;
}
