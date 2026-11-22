// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DisabledAction } from "@/components/ui/disabled-action";

afterEach(cleanup);

describe("DisabledAction", () => {
  it("is focusable, marked aria-disabled, and described by visible reason text", () => {
    render(<DisabledAction reason="PDF आयात चरण ४ मा थपिनेछ।">PDF आयात गर्नुहोस्</DisabledAction>);
    const button = screen.getByRole("button", { name: "PDF आयात गर्नुहोस्" });

    expect(button).toHaveProperty("disabled", false); // stays reachable by keyboard
    expect(button.getAttribute("aria-disabled")).toBe("true");
    const reasonId = button.getAttribute("aria-describedby");
    expect(reasonId).toBeTruthy();
    expect(document.getElementById(reasonId!)?.textContent).toContain("PDF आयात चरण ४ मा थपिनेछ।");

    button.focus();
    expect(document.activeElement).toBe(button);
  });

  it("never submits a surrounding form", () => {
    const onSubmit = vi.fn((e: SubmitEvent) => e.preventDefault());
    render(
      <form onSubmit={(e) => onSubmit(e.nativeEvent as SubmitEvent)}>
        <DisabledAction reason="उपलब्ध छैन">पठाउनुहोस्</DisabledAction>
      </form>,
    );
    const button = screen.getByRole("button", { name: "पठाउनुहोस्" });
    expect(button.getAttribute("type")).toBe("button");
    fireEvent.click(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows the optional phase badge inside the reason", () => {
    render(
      <DisabledAction reason="कारण" badge="चरण ३ मा आउँदैछ">
        ब्याकअप
      </DisabledAction>,
    );
    const button = screen.getByRole("button", { name: "ब्याकअप" });
    const reason = document.getElementById(button.getAttribute("aria-describedby")!);
    expect(reason?.textContent).toContain("चरण ३ मा आउँदैछ");
  });
});
