import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const blockedImpacts = new Set(["serious", "critical"]);

export async function expectNoSeriousAccessibilityViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  const violations = results.violations.filter((violation) =>
    violation.impact !== null && blockedImpacts.has(violation.impact)
  );
  const summary = violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    targets: violation.nodes.map((node) => node.target.join(" ")),
  }));

  expect(summary, "serious or critical accessibility violations").toEqual([]);
}
