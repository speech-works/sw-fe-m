import { helplineAfterHangUp, LAST_WORDS_MS } from "../lastWords";

const resource = { countryCode: "US", helplineName: "988 Lifeline", phone: "988", description: "" };
const line = () => ({ onmessage: null, onclose: null, onerror: null }) as any;
const text = (message: unknown) => ({ data: JSON.stringify(message) });

describe("after a hang up", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("takes the helpline, and nothing else", async () => {
    const l = line();
    const heard = helplineAfterHangUp(l);
    l.onmessage({ data: new ArrayBuffer(8) });
    l.onmessage({ data: "not json" });
    l.onmessage(text({ type: "ai_response", text: "Hi" }));
    l.onmessage(text({ type: "crisis_resources" }));
    l.onmessage(text({ type: "crisis_resources", resource }));
    expect(await heard).toEqual(resource);
    expect(l.onmessage).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("ends as soon as the server closes the line", async () => {
    for (const how of ["onclose", "onerror"]) {
      const l = line();
      const heard = helplineAfterHangUp(l);
      l[how]({});
      expect(await heard).toBeNull();
      expect(jest.getTimerCount()).toBe(0);
    }
  });

  it("never waits longer than the limit", async () => {
    const heard = helplineAfterHangUp(line());
    jest.advanceTimersByTime(LAST_WORDS_MS);
    expect(await heard).toBeNull();
  });
});
