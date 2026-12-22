import { expect, test, type Page } from "@playwright/test";

// Each test starts fresh: drafts live in localStorage, which Playwright isolates per test.

async function review(page: Page) {
  await page.getByRole("button", { name: /Review request/ }).click();
  await expect(page.getByRole("heading", { name: /Review/ }).first()).toBeVisible();
}

test.describe("Spec Sense end to end", () => {

  test("problem statement: review → assumptions → client message → reply", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.getByRole("button", { name: /Problem-statement example/ }).click();
    await expect(page.getByLabel("Client request")).toHaveValue("Build a modern website quickly");
    await review(page);

    // Nothing in "Build a modern website quickly" fixes the scope: it must not be confirmed.
    await expect(page.getByText("Missing: never said, but you need it to price the work")).toBeVisible();
    await expect(page.getByText("modern", { exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: /Suggest safe defaults/ }).click();
    await expect(page.getByText(/Assumed: awaiting approval/).first()).toBeVisible();

    await page.getByRole("tab", { name: "Client message" }).click();
    const msg = page.getByLabel("Client message");
    await expect(msg).toHaveValue(/\?/);

    await page.getByRole("button", { name: "Fill a sample reply" }).click();
    await page.getByRole("button", { name: "Update the brief from this reply" }).click();
    await expect(page.getByText("What changed")).toBeVisible();
    await expect(page.getByText(/Approved by client/).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("privacy: phone, email and names are hidden from what the AI would receive", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Client request").fill("Hi, I am Ramesh. Call me on 98765 43210 or mail ramesh.k@gmail.com. Need a 5 page website for my shop by 20 Jan.");
    await page.getByText("Show exactly what the AI receives").click();
    const preview = page.locator("pre, code, [class*=font-mono]").filter({ hasText: "website" }).first();
    await expect(preview).toContainText("[PHONE_1]");
    await expect(preview).toContainText("[EMAIL_1]");
    await expect(preview).not.toContainText("98765");
    await expect(preview).not.toContainText("ramesh.k@gmail.com");
  });

  test("firewall: planted AI claims are rejected and never confirmed", async ({ page }) => {
    await page.goto("/");
    await page.getByText(/More examples/).click();
    await page.getByRole("button", { name: /Bakery \(WhatsApp\)/ }).click();
    await page.getByText("Advanced options").click();
    await page.getByRole("switch", { name: "Firewall test" }).click();
    await review(page);
    await expect(page.getByText(/Assumption firewall: 3 AI claims rejected/)).toBeVisible();
    // The claims are listed as rejected, but none reaches the brief's confirmed sections.
    await page.getByRole("tab", { name: "Draft brief" }).click();
    const text = await page.locator("body").innerText();
    const brief = text.slice(text.indexOf("Confirmed requirements"), text.indexOf("Unclear — needs the client's answer"));
    expect(brief.length).toBeGreaterThan(20);
    expect(brief).not.toContain("Razorpay");
    expect(brief).not.toContain("50,000");
    expect(text).toContain("Budget: To be confirmed");
  });

  test("contradictions: shown with two quotes, settled by the reply", async ({ page }) => {
    await page.goto("/?demo=conflicts-en&stage=review");
    await expect(page.getByText(/3 contradictions in the request/)).toBeVisible();
    await page.getByLabel("Client reply").fill("1. 8 pages\n2. Add login\n3. I'll send the changes");
    await page.getByRole("button", { name: "Update the brief from this reply" }).click();
    await expect(page.getByText(/Client's answer/).first()).toBeVisible();
  });

  test("WhatsApp chat: only the client's words, timeline, and a transcribed voice note", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /WhatsApp chat \(3 days\)/ }).click();
    await expect(page.getByText("WhatsApp chat detected")).toBeVisible();
    await expect(page.getByLabel("Which person in the chat is the client")).toHaveValue("Ravi");

    await page.getByRole("button", { name: /Add what the voice note from 13 Dec, 7:05 pm says/ }).click();
    await page.getByLabel(/What does the voice note from 13 Dec, 7:05 pm say/).fill("Also include 3 revisions");
    await page.getByRole("button", { name: "Add to the chat" }).click();
    await expect(page.getByLabel("Client request")).toHaveValue(/🎤 Voice note \(transcribed\): Also include 3 revisions/);

    await review(page);
    await expect(page.getByText(/1 requirement changed during the chat/)).toBeVisible();
    await expect(page.getByText(/1 voice note was transcribed by you/)).toBeVisible();
    await expect(page.getByText(/not Ravi's words/)).toBeVisible();
    // The freelancer's own price is shown greyed out and never becomes the budget.
    await page.getByRole("tab", { name: "Draft brief" }).click();
    await expect(page.locator("body")).toContainText("Budget is 15k");
    await expect(page.locator("body")).not.toContainText(/Budget:\*?\*? .*25k/);
  });

  test("drafts survive a reload", async ({ page }) => {
    await page.goto("/");
    await page.getByText(/More examples/).click();
    await page.getByRole("button", { name: /Saree shop/ }).click();
    await review(page);
    await page.reload();
    await expect(page.getByRole("heading", { name: /Review/ }).first()).toBeVisible();
  });
});

test.describe("judge tour and PDF", () => {
  test("the 60-second tour walks through the 6 standout features and ends on an empty request", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Take the 60-second tour/ }).click();
    const tour = page.getByRole("dialog");
    const titles = [/Contradictions/, /WhatsApp chat/, /Hinglish and Tanglish/, /cannot invent facts/, /reply settles it/, /Scope creep/];
    const targets = ["section[aria-labelledby='conflicts-h']", "section[aria-labelledby='changes-h']", "#original-text", "#firewall-log", "#step-reply", "#step-scope"];
    for (let i = 0; i < titles.length; i++) {
      await expect(tour.getByRole("heading")).toHaveText(titles[i]);
      await expect(page.locator(targets[i])).toBeVisible();
      if (i < titles.length - 1) await tour.getByRole("button", { name: /Next/ }).click();
    }
    await tour.getByRole("button", { name: "Try your own request" }).click();
    await expect(tour).toBeHidden();
    await expect(page.getByLabel("Client request")).toHaveValue("");
  });

  test("?tour=1 opens the tour directly, and Escape closes it", async ({ page }) => {
    await page.goto("/?tour=1");
    await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(/Contradictions/);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("Save as PDF prints only the brief", async ({ page }) => {
    await page.goto("/?demo=en");
    await page.evaluate(() => {
      const w = window as unknown as { __printed: string | null };
      w.__printed = null;
      const orig = document.createElement.bind(document);
      document.createElement = ((t: string, o?: ElementCreationOptions) => {
        const el = orig(t, o);
        if (t === "iframe")
          setTimeout(() => {
            const f = el as HTMLIFrameElement;
            f.contentWindow!.print = () => { w.__printed = f.contentDocument!.body.innerText; };
          }, 0);
        return el;
      }) as typeof document.createElement;
    });
    await page.getByRole("button", { name: /Save as PDF/ }).click();
    const printed = await page.waitForFunction(() => (window as unknown as { __printed: string | null }).__printed).then((h) => h.jsonValue());
    expect(printed).toContain("Website project brief");
    expect(printed).toContain("Confirmed requirements");
    expect(printed).not.toContain("Paste the client");
  });
});

test.describe("client answer link", () => {
  test("freelancer makes a link, the client answers on a phone, and the reply updates the brief", async ({ page, context }) => {
    await page.goto("/?demo=en&stage=review");
    await page.getByRole("button", { name: /Suggest safe defaults/ }).click();
    await page.getByRole("tab", { name: "Client message" }).click();
    const panel = page.locator("section[aria-labelledby='answer-link-h']");
    await expect(panel).toBeVisible();
    await panel.getByLabel(/Your WhatsApp number/).fill("98765 43210");
    const link = await panel.getByRole("link", { name: /Preview as client/ }).getAttribute("href");
    expect(link).toMatch(/\/answer\/#f=/);
    expect(link).not.toContain("98765%2043210");

    const client = await context.newPage();
    await client.setViewportSize({ width: 390, height: 844 });
    await client.goto(link!);
    await expect(client.getByRole("heading", { name: /A few quick questions/ })).toBeVisible();
    await client.getByLabel(/^1\./).fill("5 pages");
    await client.getByRole("group", { name: "Assumption A1" }).getByRole("button", { name: /That's fine/ }).click();
    await client.getByRole("group", { name: "Assumption A2" }).getByRole("button", { name: /Change it/ }).click();
    await client.getByLabel("A2: What should it be instead?").fill("I will buy the domain myself");
    const reply = await client.getByLabel("Your reply").innerText();
    expect(reply).toContain("1. 5 pages");
    expect(reply).toContain("A1 ok");
    expect(reply).toContain("A2 no, I will buy the domain myself");
    const wa = await client.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href");
    expect(wa).toMatch(/^https:\/\/wa\.me\/919876543210\?text=1\.%205%20pages/);
    await client.close();

    await page.getByLabel("Client reply").fill(reply);
    await page.getByRole("button", { name: "Update the brief from this reply" }).click();
    await expect(page.getByText(/Approved by client/).first()).toBeVisible();
    await expect(page.locator("body")).toContainText("A2 no, I will buy the domain myself");
  });

  test("a Hinglish request still gets an English message and answer page", async ({ page, context }) => {
    await page.goto("/?demo=hinglish&stage=review");
    await page.getByRole("tab", { name: "Client message" }).click();
    await expect(page.getByRole("textbox", { name: "Client message" })).toHaveValue(/^Hi! Thanks for reaching out/);
    const link = await page.locator("section[aria-labelledby='answer-link-h']").getByRole("link", { name: /Preview as client/ }).getAttribute("href");
    const client = await context.newPage();
    await client.goto(link!);
    await expect(client.getByRole("heading", { level: 1 })).toHaveText("A few quick questions before the price");
    await expect(client.getByText("Send on WhatsApp")).toBeVisible();
  });

  test("a cut-off link shows a friendly message", async ({ page }) => {
    await page.goto("/answer/#f=abc");
    await expect(page.getByRole("heading", { name: "This link is incomplete" })).toBeVisible();
  });
});

test.describe("scope creep and quote verdict", () => {
  test("a later message is checked against the agreed brief", async ({ page }) => {
    await page.goto("/?demo=en");
    const step = page.locator("#step-scope");
    await step.getByLabel("Follow-up from the client").fill("Hi! Actually make it 8 pages. Can you also add a blog?");
    await step.getByRole("button", { name: "Check against the brief" }).click();
    await expect(step.getByText(/2 changes to the agreed scope/)).toBeVisible();
    await expect(step.getByText("Actually make it 8 pages", { exact: false }).first()).toBeVisible();
    await expect(step.getByLabel("Suggested reply")).toHaveValue(/is new\. Happy to add it as an extra/);
    await step.getByLabel("Follow-up from the client").fill("Thanks, 5 pages is fine.");
    await step.getByRole("button", { name: "Check against the brief" }).click();
    await expect(step.getByText(/No scope creep/)).toBeVisible();
  });

  test("the verdict says what blocks a price", async ({ page }) => {
    await page.goto("/?demo=ps&stage=review");
    await expect(page.getByRole("status", { name: "Quote verdict" })).toContainText("Not ready to quote");
    await expect(page.getByRole("status", { name: "Quote verdict" })).toContainText("Budget");
  });
});
