import { expect, type Page } from "@playwright/test";

export async function expectNoHorizontalOverflow(page: Page, screenName: string) {
  const report = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const scrollWidth = Math.max(
      document.documentElement.scrollWidth,
      document.body.scrollWidth,
    );
    const offenders = Array.from(document.body.querySelectorAll<HTMLElement>("*"))
      .map((element) => {
        const bounds = element.getBoundingClientRect();
        return {
          element: element.tagName.toLowerCase(),
          className: typeof element.className === "string"
            ? element.className || null
            : element.getAttribute("class"),
          left: Math.round(bounds.left),
          right: Math.round(bounds.right),
          width: Math.round(bounds.width),
        };
      })
      .filter((item) => item.width > 0 && (item.left < -1 || item.right > viewportWidth + 1))
      .slice(0, 10);

    return {
      viewportWidth,
      scrollWidth,
      overflow: Math.max(0, scrollWidth - viewportWidth),
      offenders,
    };
  });

  expect(
    report.overflow,
    `${screenName} must fit the mobile viewport. Offenders: ${JSON.stringify(report.offenders)}`,
  ).toBe(0);
}
