import assert from "node:assert/strict";
import { test } from "node:test";

import { publicResumeSections } from "../config/publicResume.ts";

test("web resume preserves published order and omits private fields and disabled CV content", () => {
  const sections = publicResumeSections({
    sections_order: ["education", "experience", "summary", "personal", "projects", "experience"],
    personal: { phone: "Excluded phone", notes: "Excluded personal notes" },
    education: { title: "Education", items: [{ degree: "Example degree", institution: "Example institute" }] },
    experience: {
      title: "Work Experience",
      items: [
        { role: "Engineer", company: "Example company", period: "2024–Present", bullets: ["Built a tool"] },
        { enabled: false, role: "Excluded role" },
      ],
    },
    summary: { title: "About me", content: "Example summary" },
    projects: { title: "Projects", enabled: false, items: [{ name: "Excluded project" }] },
  });

  assert.deepEqual(
    sections.map(({ id }) => id),
    ["education", "experience", "summary"],
  );
  assert.match(sections[1].content, /### Engineer\n\nExample company · 2024–Present\n\n- Built a tool/);
  assert.doesNotMatch(JSON.stringify(sections), /Excluded/);
});
