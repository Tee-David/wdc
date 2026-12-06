import { expect, test, type Page } from "@playwright/test";

/**
 * THE DESKTOP MENU IS A FILM STRIP; THE PHONE'S IS STILL THE PANEL.
 *
 * The owner picked the film strip for desktop and asked for the phone menu to
 * be left exactly as it was, so the line between them is the thing worth
 * pinning: 768px and up gets the reel, below it gets the panel and never even
 * loads the reel's code. What else goes wrong without looking wrong in a quick
 * check: the arrow keys only working after a keyboard open, the page behind
 * scrolling under the reel, the reel staying open after a choice, and the
 * header's own button vanishing while it is open.
 */

/* Both covers: the intro, and the first-load preloader, which plays on phones
   too now and kept the menu's slide busy while this measured it. */
const skipIntro = (page: Page) =>
  page.addInitScript(() => {
    try {
      localStorage.setItem("wdc-intro-seen-at", String(Date.now()));
      localStorage.setItem("wdc-preload-seen-at", String(Date.now()));
    } catch { /* private mode */ }
  });

test.describe("on a desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the button opens the reel, the arrows move it, a choice goes there, Escape closes", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/", { waitUntil: "load" });
    const toggle = page.getByRole("button", { name: "Open menu" });
    await toggle.click();

    const reel = page.getByRole("dialog", { name: "Menu" });
    await expect(reel).toBeVisible();
    await expect(page.locator(".sm-panel")).toHaveAttribute("data-open", "false");
    /* It starts on the page you are on. */
    await expect(page.locator(".fm-frame.is-centre .fm-title")).toHaveText("Home");

    /* The arrows work after opening with the MOUSE, which is the case that
       once did nothing (the keys were only heard from inside the dialog). */
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".fm-frame.is-centre .fm-title")).toHaveText("Our Works");
    await page.keyboard.press("End");
    await expect(page.locator(".fm-frame.is-centre .fm-title")).toHaveText("Contact Us");
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");

    /* Everything is a real link, so the pages stay crawlable. */
    await expect(page.locator(".fm-frame").first()).toHaveAttribute("href", "/");

    /* The header's own button and CTA stay on screen over the reel. */
    await expect(page.getByRole("button", { name: "Close menu" })).toBeVisible();
    await expect(page.locator("header").getByRole("link", { name: /Start a project/i })).toBeVisible();

    await page.locator(".fm-frame.is-centre").click();
    await expect(page).toHaveURL(/\/work$/, { timeout: 8000 });
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);

    /* And it closes on Escape. */
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.locator(".fm-frame.is-cur .fm-title")).toHaveText("Our Works");
    await page.keyboard.press("Escape");
    await expect(page.locator("#film-menu.is-open")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("the arrows step the reel, Previous hides on the first page, Next goes round", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/", { waitUntil: "load" });
    await page.getByRole("button", { name: "Open menu" }).click();
    const title = page.locator(".fm-frame.is-centre .fm-title");
    const prev = page.locator(".fm-arrow--prev");
    const next = page.locator(".fm-arrow--next");
    await expect(title).toHaveText("Home");
    await expect(prev).toBeHidden();
    await next.click();
    await expect(title).toHaveText("Our Works");
    await expect(prev).toBeVisible();
    await prev.click();
    await expect(title).toHaveText("Home");
    await page.keyboard.press("End");
    await expect(title).toHaveText("Contact Us");
    await next.click();
    await expect(title).toHaveText("Home");
  });

  test("the wheel steps the reel and the page behind does not scroll", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/", { waitUntil: "load" });
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.locator("#film-menu.is-open")).toBeVisible();
    await page.mouse.move(720, 400);
    await page.mouse.wheel(0, 300);
    await expect(page.locator(".fm-frame.is-centre .fm-title")).toHaveText("Our Works");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});

test.describe("the line between the two menus", () => {
  test("767px gets the panel and never loads the reel", async ({ page }) => {
    await skipIntro(page);
    await page.setViewportSize({ width: 767, height: 900 });
    await page.goto("/", { waitUntil: "load" });
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.locator(".sm-panel")).toHaveAttribute("data-open", "true");
    await expect(page.locator("#film-menu")).toHaveCount(0);
  });

  test("768px gets the reel", async ({ page }) => {
    await skipIntro(page);
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/", { waitUntil: "load" });
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.locator("#film-menu.is-open")).toBeVisible();
    await expect(page.locator(".sm-panel")).toHaveAttribute("data-open", "false");
  });
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("the menu is the panel, exactly as before", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/", { waitUntil: "load" });
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.locator(".sm-panel")).toHaveAttribute("data-open", "true");
    await expect(page.locator("#film-menu")).toHaveCount(0);
    for (const name of ["Home", "Our Works", "Services", "Blog", "About Us", "Contact Us"]) {
      await expect(page.locator(".sm-panel").getByRole("link", { name: `Go to ${name}` })).toBeVisible();
    }
  });

  test("the panel is the whole screen even when the header bar is glass", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/contact", { waitUntil: "load" });
    /* Scrolled again until the page has hydrated and heard it. */
    await expect.poll(async () => {
      await page.evaluate(() => window.scrollTo(0, 900 + Math.random()));
      return page.locator(".hd-bar.is-glass").count();
    }).toBe(1);
    /* The glass bar's backdrop-filter used to become the containing block for
       the fixed panel, leaving a gap at the top and the panel inset. */
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.locator(".sm-panel")).toHaveAttribute("data-open", "true");
    await page.waitForTimeout(1200);
    const box = await page.locator(".sm-panel").boundingBox();
    const vp = page.viewportSize()!;
    expect(box).not.toBeNull();
    expect(Math.round(box!.x)).toBe(0);
    expect(Math.round(box!.y)).toBe(0);
    expect(Math.round(box!.width)).toBe(vp.width);
    expect(Math.round(box!.height)).toBe(vp.height);
  });
});
