/** Autosave at the core: debounce, flush, gestures, and the cases that must never loop (conflict, rule errors, failures). */
import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { autosave, prepareWrite, StorageError } from "@pagehub/engine";
import { htmlKit } from "@pagehub/engine/kits";
import { createTestEditor } from "@pagehub/engine/testing";
import { saveSession } from "../src/features/save/saveSession.ts";
import { autosaveHeld, holdAutosave } from "../src/features/save/saveHolds.ts";

const FAST = { idleMs: 20, maxWaitMs: 300, minGapMs: 10, pausedRetryMs: 60 };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const editor = (extra: unknown[] = []) => createTestEditor({ files: { "index.liquid": "<h1>Hi</h1>\n" }, extensions: [htmlKit(), ...(extra as never[])] });
const edit = (e: ReturnType<typeof editor>, text: string) => e.dispatch((tr) => tr.setText(e.get("h1"), text));
/** Count save attempts (a `saving` event per attempt that had files to write). */
const attempts = (e: ReturnType<typeof editor>) => {
  const n = { count: 0 };
  e.on("saving", () => n.count++);
  return n;
};

describe("autosave", () => {
  it("saves once after edits go quiet; a burst of edits is one write", async () => {
    const e = editor();
    const auto = autosave(e, FAST);
    edit(e, "A");
    edit(e, "AB");
    edit(e, "ABC");
    await wait(100);
    assert.equal(e.memory.writes, 0, "not before the editor's change debounce plus the idle time");
    await wait(700);
    assert.equal(e.memory.writes, 1);
    assert.match(e.memory.snapshot()["index.liquid"]!, /ABC/);
    assert.deepEqual(e.dirty(), []);
    auto.stop();
  });

  it("saves during continuous typing no later than maxWaitMs after the first edit", async () => {
    const e = editor();
    const auto = autosave(e, { ...FAST, idleMs: 5000, maxWaitMs: 700 });
    edit(e, "A");
    await wait(2000);
    assert.equal(e.memory.writes, 1, "idle never came; the max wait did");
    auto.stop();
  });

  it("flush saves right now, and asks buffered edits to commit first", async () => {
    const e = editor();
    let committed = 0;
    const auto = autosave(e, { ...FAST, idleMs: 60_000, beforeFlush: () => void committed++ });
    edit(e, "Z");
    const r = await auto.flush();
    assert.equal(r?.ok, true);
    assert.equal(committed, 1);
    assert.equal(e.memory.writes, 1);
    auto.stop();
  });

  it("waits while a gesture holds saving, then saves", async () => {
    const e = editor();
    let busy = true;
    const auto = autosave(e, { ...FAST, isBusy: () => busy });
    edit(e, "G");
    await wait(900);
    assert.equal(e.memory.writes, 0);
    busy = false;
    await wait(500);
    assert.equal(e.memory.writes, 1);
    auto.stop();
    const release = holdAutosave();
    assert.equal(autosaveHeld(), true);
    release();
    release();
    assert.equal(autosaveHeld(), false);
  });

  it("a conflict does not loop: one attempt, then nothing until it is settled", async () => {
    const e = editor();
    e.destroy(); // no watch rebase: the stale write must collide
    const n = attempts(e);
    const auto = autosave(e, FAST);
    e.memory.external("index.liquid", "<h1>Theirs</h1>\n");
    edit(e, "Mine");
    await wait(1500);
    assert.equal(n.count, 1);
    assert.equal(e.conflicts.size, 1);
    assert.equal(auto.unsaveable(), true);
    assert.equal(await auto.flush(), null, "a flush doesn't write over a conflict either");
    await e.resolveConflict("index.liquid", "override");
    assert.match(e.memory.snapshot()["index.liquid"]!, /Mine/);
    auto.stop();
  });

  it("a file a rule blocked is not retried until its text changes", async () => {
    const e = editor([prepareWrite("lint", () => ({ errors: ["unclosed tag"] }))]);
    const n = attempts(e);
    const auto = autosave(e, FAST);
    edit(e, "bad");
    await wait(1200);
    assert.equal(n.count, 1);
    assert.equal(e.memory.writes, 0);
    assert.equal(auto.unsaveable(), true);
    edit(e, "still bad");
    await wait(1200);
    assert.equal(n.count, 2, "new text, one new attempt");
    auto.stop();
  });

  it("maintenance is a pause: status 'paused', retried until the host lifts it", async () => {
    const e = editor();
    saveSession(e); // listens for the save events like the top bar does
    const real = e.memory.writeBatch!.bind(e.memory);
    let frozen = true;
    let calls = 0;
    e.memory.writeBatch = async (...args: Parameters<typeof real>) => {
      calls++;
      if (frozen) throw new StorageError("maintenance", "maintenance", { status: 503 });
      return real(...args);
    };
    const auto = autosave(e, FAST);
    edit(e, "M");
    await wait(1000);
    assert.equal(saveSession(e).get().status, "paused");
    assert.equal(e.memory.writes, 0);
    frozen = false;
    await wait(500);
    assert.equal(e.memory.writes, 1, "saved once the freeze lifted");
    assert.equal(saveSession(e).get().status, "saved");
    assert.ok(calls >= 2);
    auto.stop();
  });

  it("repeated network failures back off and stop; the next edit starts over", async () => {
    const e = editor();
    let calls = 0;
    e.memory.writeBatch = async () => {
      calls++;
      throw new StorageError("network", "offline");
    };
    e.memory.write = e.memory.writeBatch as never;
    const auto = autosave(e, FAST);
    edit(e, "N");
    await wait(1500);
    assert.equal(calls, 1, "the first retry waits 6s; no hammering");
    auto.stop();
  });

  it("a leave-flush that failed is retried, and leaving again warns", async () => {
    const e = editor();
    const real = e.memory.writeBatch!.bind(e.memory);
    let offline = true;
    e.memory.writeBatch = async (...args: Parameters<typeof real>) => {
      if (offline) throw new StorageError("network", "offline");
      return real(...args);
    };
    const auto = autosave(e, FAST);
    edit(e, "Left");
    assert.equal(await auto.flush(), null);
    assert.equal(auto.unsaveable(), true, "leaving now would lose the edit");
    offline = false;
    await wait(3600);
    assert.equal(e.memory.writes, 1, "saved by itself once the server answers");
    auto.stop();
  });

  it("a save someone else started (Cmd+S) that fails while autosave was due is retried", async () => {
    const e = editor();
    const real = e.memory.writeBatch!.bind(e.memory);
    let calls = 0;
    e.memory.writeBatch = async (...args: Parameters<typeof real>) => {
      if (++calls > 1) return real(...args);
      await wait(1200);
      throw new StorageError("network", "timed out");
    };
    const auto = autosave(e, FAST);
    edit(e, "K");
    await e.save().catch(() => {});
    await wait(3600);
    assert.equal(e.memory.writes, 1);
    auto.stop();
  });

  it("leaving warns when the storage can't finish the save after the page is gone, or an edit waits behind a running save", async () => {
    const e = editor();
    const auto = autosave(e, { ...FAST, idleMs: 60_000 });
    edit(e, "Big");
    assert.equal(auto.unsaveable(), false);
    e.storage.savesOnLeave = (changes) => changes.every((c) => "delete" in c || c.text.length < 5);
    assert.equal(auto.unsaveable(), true);
    e.storage.savesOnLeave = () => true;
    let release!: () => void;
    const real = e.memory.writeBatch!.bind(e.memory);
    e.memory.writeBatch = async (...args: Parameters<typeof real>) => {
      await new Promise<void>((r) => (release = r));
      return real(...args);
    };
    const first = auto.flush();
    await wait(5);
    assert.equal(auto.unsaveable(), false, "everything dirty is on its way");
    edit(e, "Bigger");
    assert.equal(auto.unsaveable(), true, "this edit can only go once the first save answers");
    release();
    await first;
    auto.stop();
  });

  it("a viewer never autosaves", async () => {
    const e = createTestEditor({ files: { "index.liquid": "<h1>Hi</h1>\n" }, extensions: [htmlKit()], role: "viewer" } as never);
    const auto = autosave(e, FAST);
    assert.equal(await auto.flush(), null);
    auto.stop();
  });
});

describe("an edit that stays unsaved is reported once, with why", () => {
  /** Advance fake time one second at a time, letting each save settle. */
  const run = async (seconds: number, each?: (s: number) => void) => {
    for (let i = 0; i < seconds; i++) {
      each?.(i);
      mock.timers.tick(1000);
      for (let j = 0; j < 30; j++) await Promise.resolve();
    }
  };
  const watched = async (setUp: (e: ReturnType<typeof editor>) => { busy?: () => boolean; extra?: never } | void, body: (e: ReturnType<typeof editor>) => Promise<void>, e = editor()) => {
    mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
    const reasons: string[] = [];
    e.on("unsaved", (x) => reasons.push(x.reason));
    const opts = setUp(e);
    const auto = autosave(e, { isBusy: opts?.busy });
    try {
      await body(e);
    } finally {
      auto.stop();
      mock.timers.reset();
    }
    return reasons;
  };
  const failing = (code: ConstructorParameters<typeof StorageError>[0]) => (e: ReturnType<typeof editor>) => {
    e.memory.writeBatch = async () => {
      throw new StorageError(code);
    };
  };
  const once = async (e: ReturnType<typeof editor>) => {
    edit(e, "X");
    await run(90);
  };

  it("continuous editing that saves normally says nothing", async () => {
    let n = 0;
    const reasons = await watched(() => {}, (e) => run(180, () => edit(e, `t${n++}`)));
    assert.deepEqual(reasons, []);
  });

  it("nor does an editor nobody edits, or an edit undone before the 30 seconds are up", async () => {
    assert.deepEqual(await watched(() => {}, () => run(90)), []);
    const reasons = await watched(() => ({ busy: () => true }), async (e) => {
      edit(e, "X");
      await run(10);
      edit(e, "Hi");
      await run(90);
    });
    assert.deepEqual(reasons, []);
  });

  it("not before 30 seconds; a gesture that never ends", async () => {
    const reasons = await watched(() => ({ busy: () => true }), async (e) => {
      edit(e, "X");
      await run(29);
      e.on("unsaved", () => {});
    });
    assert.deepEqual(reasons, []);
    assert.deepEqual(await watched(() => ({ busy: () => true }), once), ["gesture"]);
  });

  it("a save that never answers, a conflict, and each kind of failure", async () => {
    assert.deepEqual(await watched((e) => void (e.memory.writeBatch = () => new Promise(() => {})), once), ["saving"]);
    assert.deepEqual(await watched((e) => (e.destroy(), e.memory.external("index.liquid", "<h1>Theirs</h1>\n")), once), ["conflict"]);
    assert.deepEqual(await watched(failing("format_changed"), once), ["stopped"]);
    assert.deepEqual(await watched(failing("maintenance"), once), ["paused"]);
    assert.deepEqual(await watched(failing("network"), once), ["backoff"]);
    assert.deepEqual(await watched(() => {}, once, editor([prepareWrite("lint", () => ({ errors: ["unclosed tag"] }))])), ["blocked"]);
  });

  it("nothing scheduled: the change never reached autosave", async () => {
    assert.deepEqual(await watched((e) => void (e.on = (() => () => {}) as never), once), ["idle"]);
  });
});
