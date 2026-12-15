import { fire, resetDom } from "./setup.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as dateRange from "../src/chunks/date-range.ts";
import { get } from "../src/state-store.ts";

describe("date-range stay rules", () => {
  const setup = () => {
    resetDom(
      '<div data-date-range="rules" data-fee="7500">' +
        '<button type="button" data-date="2026-11-01" data-price="10000" data-min-stay="3">1</button>' +
        '<button type="button" data-date="2026-11-02" data-price="10000">2</button>' +
        '<button type="button" data-date="2026-11-03" data-price="10000" data-no-checkout="true">3</button>' +
        '<button type="button" data-date="2026-11-04" data-price="10000" data-no-checkin="true">4</button>' +
        '<button type="button" data-date="2026-11-05" data-price="10000">5</button>' +
        "</div>"
    );
    dateRange.mount(document.querySelector("[data-date-range]")!);
    return (d: string) => document.querySelector<HTMLElement>(`[data-date="${d}"]`)!;
  };

  it("won't end a stay under the check-in night's minimum, and says why", () => {
    const day = setup();
    day("2026-11-01").click();
    day("2026-11-02").click();
    assert.equal(get("rules:out"), undefined);
    assert.match(String(get("rules:hint")), /at least 3 nights/);
  });

  it("won't start on a no-check-in day or end on a no-check-out day", () => {
    const day = setup();
    day("2026-11-04").click();
    assert.equal(get("rules:in"), undefined);
    assert.match(String(get("rules:hint")), /can't check in/);
    day("2026-11-02").click();
    day("2026-11-03").click();
    assert.equal(get("rules:out"), undefined);
    assert.match(String(get("rules:hint")), /can't check out/);
  });

  it("charges the tax percent on the nights and fee", () => {
    const day = setup();
    document.querySelector("[data-date-range]")!.setAttribute("data-tax-percent", "10");
    dateRange.mount(document.querySelector("[data-date-range]")!);
    day("2026-11-02").click();
    day("2026-11-05").click();
    assert.equal(get("rules:total"), "$412.50");
  });

  it("shows a yen total in whole yen", () => {
    const day = setup();
    document.querySelector("[data-date-range]")!.setAttribute("data-currency", "jpy");
    dateRange.mount(document.querySelector("[data-date-range]")!);
    day("2026-11-02").click();
    day("2026-11-05").click();
    // Three nights of 10,000 yen and a 7,500 yen fee.
    assert.equal(get("rules:total"), "¥37,500");
  });

  it("adds the fee once to a valid stay and clears the hint", () => {
    const day = setup();
    day("2026-11-02").click();
    day("2026-11-05").click();
    assert.equal(get("rules:hint"), undefined);
    assert.equal(get("rules:total"), "$375.00");
  });
});

describe("date-range length-of-stay discounts", () => {
  const nights = (count: number, attrs: string) => {
    const days = Array.from({ length: count }, (_, i) => {
      const d = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
      return `<button type="button" data-date="${d}" data-price="20000">${i + 1}</button>`;
    });
    const out = new Date(Date.UTC(2026, 10, 1 + count)).toISOString().slice(0, 10);
    days.push(`<button type="button" data-date="${out}" data-price="20000">out</button>`);
    resetDom(`<div data-date-range="los" ${attrs}>${days.join("")}</div>`);
    dateRange.mount(document.querySelector("[data-date-range]")!);
    const at = (i: number) => document.querySelectorAll<HTMLElement>("[data-date]")[i]!;
    at(0).click();
    at(count).click();
  };

  it("takes the weekly percent off the nights, then adds the fee and tax on what is left", () => {
    nights(8, 'data-weekly-percent="10" data-monthly-percent="20" data-fee="7500" data-tax-percent="10"');
    // 8 x $200 = $1,600 less 10% = $1,440, plus $75 fee = $1,515, plus 10% tax.
    assert.equal(get("los:total"), "$1,666.50");
    assert.equal(get("los:saved"), "You save $160.00 on a weekly stay");
  });

  it("takes the monthly percent instead from 28 nights", () => {
    nights(28, 'data-weekly-percent="10" data-monthly-percent="20"');
    assert.equal(get("los:total"), "$4,480.00");
    assert.equal(get("los:saved"), "You save $1,120.00 on a monthly stay");
  });

  it("gives a long stay the weekly percent when there is no monthly one", () => {
    nights(30, 'data-weekly-percent="10"');
    assert.equal(get("los:total"), "$5,400.00");
  });

  it("charges full price under 7 nights and for a bad percent", () => {
    nights(6, 'data-weekly-percent="10"');
    assert.equal(get("los:total"), "$1,200.00");
    assert.equal(get("los:saved"), undefined);
    nights(8, 'data-weekly-percent="100" data-monthly-percent="abc"');
    assert.equal(get("los:total"), "$1,600.00");
    assert.equal(get("los:saved"), undefined);
  });
});

describe("date-range part payment", () => {
  const pick = (from: string, to: string, attrs: string) => {
    resetDom(
      `<form><input type="checkbox" name="cardConsent"><div data-date-range="pp" ${attrs}>` +
        `<button type="button" data-date="${from}" data-price="20000">in</button>` +
        `<button type="button" data-date="${to}" data-price="20000">out</button></div></form>`
    );
    dateRange.mount(document.querySelector("[data-date-range]")!);
    const at = (i: number) => document.querySelectorAll<HTMLElement>("[data-date]")[i]!;
    at(0).click();
    at(1).click();
    return document.querySelector<HTMLInputElement>('input[name="cardConsent"]')!;
  };
  const SPLIT = 'data-part-percent="30" data-balance-days="30" data-fee="7500" data-tax-percent="10"';

  it("splits each line, names the due date and requires the card agreement", () => {
    const consent = pick("2099-06-01", "2099-06-02", SPLIT);
    // $200 + $75 + $27.50 tax = $302.50; 30% of each line = $60 + $22.50 + $8.25.
    assert.equal(get("pp:total"), "$302.50");
    assert.equal(get("pp:today"), "$90.75");
    assert.equal(get("pp:balance"), "$211.75");
    assert.equal(get("pp:due"), "May 2, 2099");
    assert.equal(consent.required, true);
    assert.equal(consent.disabled, false);
  });

  it("charges in full once the due date has passed, with the box switched off", () => {
    const consent = pick("2020-06-01", "2020-06-02", SPLIT);
    assert.equal(get("pp:total"), "$302.50");
    assert.equal(get("pp:today"), undefined);
    assert.equal(get("pp:balance"), undefined);
    assert.equal(get("pp:due"), undefined);
    assert.equal(consent.required, false);
    assert.equal(consent.disabled, true);
  });

  it("does nothing without a percent", () => {
    const consent = pick("2099-06-01", "2099-06-02", 'data-balance-days="30"');
    assert.equal(get("pp:today"), undefined);
    assert.equal(consent.required, false);
  });

  it("a balance paid by link needs no card agreement", () => {
    const consent = pick("2099-06-01", "2099-06-02", `${SPLIT} data-part-by-link="true"`);
    assert.equal(get("pp:balance"), "$211.75");
    assert.equal(get("pp:link"), "1");
    assert.equal(consent.required, false);
    assert.equal(consent.disabled, true);
  });
});

describe("date-range card fee", () => {
  const pick = (attrs: string, payBy = "") => {
    resetDom(
      `<form><input type="checkbox" name="cardConsent">` +
        (payBy ? `<input type="radio" name="payBy" value="card"${payBy === "card" ? " checked" : ""}><input type="radio" name="payBy" value="bank"${payBy === "bank" ? " checked" : ""}>` : "") +
        `<div data-date-range="cf" ${attrs}>` +
        `<button type="button" data-date="2099-06-01" data-price="20000">in</button>` +
        `<button type="button" data-date="2099-06-02" data-price="20000">out</button></div></form>`
    );
    dateRange.mount(document.querySelector("[data-date-range]")!);
    const at = (i: number) => document.querySelectorAll<HTMLElement>("[data-date]")[i]!;
    at(0).click();
    at(1).click();
  };
  const STAY = 'data-fee="7500" data-tax-percent="10"';

  it("adds the percent of the stay with its tax, and says how much", () => {
    pick(`${STAY} data-card-fee-percent="3"`);
    // $302.50 stay; 3% = $9.075, rounded to $9.08 (908 cents).
    assert.equal(get("cf:cardFee"), "$9.08");
    assert.equal(get("cf:total"), "$311.58");
  });

  it("splits the fee with the other lines", () => {
    pick(`${STAY} data-card-fee-percent="3" data-part-percent="30" data-balance-days="30"`);
    // $90.75 as before, plus 30% of 908 = 272.
    assert.equal(get("cf:today"), "$93.47");
    assert.equal(get("cf:balance"), "$218.11");
  });

  it("paying by bank has no fee, and a split by bank needs no card agreement", () => {
    pick(`${STAY} data-card-fee-percent="3" data-part-percent="30" data-balance-days="30"`, "bank");
    assert.equal(get("cf:cardFee"), undefined);
    assert.equal(get("cf:total"), "$302.50");
    assert.equal(get("cf:link"), "1");
    assert.equal(document.querySelector<HTMLInputElement>('input[name="cardConsent"]')!.required, false);
  });

  it("switching to bank and back changes the total", () => {
    pick(`${STAY} data-card-fee-percent="3"`, "card");
    assert.equal(get("cf:total"), "$311.58");
    const bank = document.querySelector<HTMLInputElement>('input[value="bank"]')!;
    bank.checked = true;
    bank.dispatchEvent(new Event("change", { bubbles: true }));
    assert.equal(get("cf:total"), "$302.50");
  });

  it("no percent, no fee", () => {
    pick(STAY);
    assert.equal(get("cf:cardFee"), undefined);
    assert.equal(get("cf:total"), "$302.50");
  });
});

describe("date-range", () => {
  const cal = () => {
    // Nov 1–2 open at $210, Nov 3 booked, Nov 4 open at $250.
    resetDom(
      '<form><input type="hidden" name="checkIn"><input type="hidden" name="checkOut">' +
        '<div data-date-range="stay">' +
        '<button type="button" data-date="2026-11-01" data-price="21000">1</button>' +
        '<button type="button" data-date="2026-11-02" data-price="21000">2</button>' +
        '<button type="button" data-date="2026-11-03" data-booked>3</button>' +
        '<button type="button" data-date="2026-11-04" data-price="25000">4</button>' +
        "</div></form>"
    );
    dateRange.mount(document.querySelector("[data-date-range]")!);
    return (d: string) => document.querySelector<HTMLElement>(`[data-date="${d}"]`)!;
  };
  const val = (n: string) => document.querySelector<HTMLInputElement>(`input[name="${n}"]`)!.value;

  it("check-in then check-out picks the stay, fills the form and totals the nights", () => {
    const day = cal();
    fire(day("2026-11-01"), "click");
    assert.equal(day("2026-11-01").getAttribute("data-range"), "start");
    assert.equal(get("stay:in"), "Sun, Nov 1");
    assert.equal(get("stay:out"), undefined);
    fire(day("2026-11-03"), "click"); // a booked night can be the check-out day
    assert.deepEqual(["2026-11-01", "2026-11-02", "2026-11-03"].map((d) => day(d).getAttribute("data-range")), ["start", "in", "end"]);
    assert.equal(val("checkIn"), "2026-11-01");
    assert.equal(val("checkOut"), "2026-11-03");
    assert.equal(get("stay:nights"), "2 nights");
    assert.equal(get("stay:total"), "$420.00");
  });

  it("a stay across a booked night starts over; a booked day can't be check-in", () => {
    const day = cal();
    fire(day("2026-11-02"), "click");
    fire(day("2026-11-04"), "click"); // Nov 3 is booked: Nov 4 becomes the new check-in
    assert.equal(day("2026-11-04").getAttribute("data-range"), "start");
    assert.equal(day("2026-11-02").getAttribute("data-range"), null);
    assert.equal(val("checkOut"), "");
    fire(day("2026-11-03"), "click"); // booked, and before check-in: ignored
    assert.equal(val("checkIn"), "2026-11-04");
  });

  it("a tap after a full stay starts a new one", () => {
    const day = cal();
    fire(day("2026-11-01"), "click");
    fire(day("2026-11-02"), "click");
    assert.equal(get("stay:nights"), "1 night");
    fire(day("2026-11-01"), "click");
    assert.equal(val("checkOut"), "");
    assert.equal(get("stay:total"), undefined);
  });
});
