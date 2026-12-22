const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

const path = require("node:path");
const live = Boolean(process.env.TEST_ORIGIN);
const origin = process.env.TEST_ORIGIN || "https://school.test";

test("review a spoken question and display the answer and sources", async (t) => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  if (!live) {
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/chat") {
        return route.fulfill({
          json: {
            answer: "There are 25 students in class 9S.",
            sources: [
              { label: "Class register" },
              { name: "Attendance report" },
            ],
          },
        });
      }
      if (url.pathname !== "/" && !url.pathname.startsWith("/_expo/"))
        return route.abort();
      const file = url.pathname === "/" ? "index.html" : url.pathname;
      return route.fulfill({ path: path.join(__dirname, "../dist", file) });
    });
  }
  // Supply deterministic recognition events without capturing microphone audio.
  await page.addInitScript(() => {
    window.webkitSpeechRecognition = class extends EventTarget {
      start() {
        this.dispatchEvent(new Event("start"));
      }
      stop() {
        const event = new Event("result");
        event.resultIndex = 0;
        const result = [
          { transcript: "How many students are in class 9S", confidence: 0.99 },
        ];
        result.isFinal = true;
        event.results = [result];
        this.dispatchEvent(event);
        this.dispatchEvent(new Event("end"));
      }
      abort() {}
    };
  });
  await page.goto(origin);
  const button = (name) => page.getByRole("button", { name });
  const input = page.getByRole("textbox");
  const send = button("Send question");
  await button("Tap to speak").click();
  await button(/Tap to stop/).click();
  assert.equal(await input.inputValue(), "How many students are in class 9S");
  await input.fill("How many students are in class 9S?");
  const response = page.waitForResponse(origin + "/api/chat", {
    timeout: 60000,
  });
  await send.click();
  const reply = await response;
  assert.equal(reply.status(), 200);
  assert.deepEqual(reply.request().postDataJSON(), {
    question: "How many students are in class 9S?",
  });
  const { answer } = await reply.json();
  assert.ok(answer.trim());
  await page.getByText(answer, { exact: true }).first().waitFor();

  if (!live) {
    await page.getByText("Class register").waitFor();
    await page.getByText("Attendance report").waitFor();
  }
  await button("Ask another question").click();
  assert.equal(await input.inputValue(), "");
  await input.fill("   ");
  assert.ok(await send.isDisabled());
  await page.route("**/api/chat", (route) => route.abort());
  await input.fill("Who are the fee defaulters?");
  await send.click();
  await page.getByText(/No answer received/).waitFor();
  assert.equal(await input.inputValue(), "Who are the fee defaulters?");
  assert.ok(await send.isEnabled());
});
