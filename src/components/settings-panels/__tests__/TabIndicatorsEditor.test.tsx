// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { TabIndicatorsEditor } from "../TabIndicatorsEditor";
import { DEFAULT_TAB_INDICATORS } from "@/lib/messageRenderingConfig";

afterEach(() => { cleanup(); });

function renderEditor(overrides = {}) {
  const onChange = vi.fn();
  const indicators = { ...structuredClone(DEFAULT_TAB_INDICATORS), ...overrides };
  render(
    <TabIndicatorsEditor
      indicators={indicators}
      onChange={onChange}
    />,
  );
  return { onChange };
}

describe("TabIndicatorsEditor", () => {
  it("renders a live preview for each of the four states", () => {
    renderEditor();
    for (const label of [
      "Error",
      "Permission request",
      "Question waiting",
      "Completed",
      "Prompt cache expiring",
    ]) {
      expect(screen.getByLabelText(`${label} preview`)).toBeTruthy();
    }
  });

  it("renders an icon picker and color input per state", () => {
    renderEditor();
    expect(screen.getAllByLabelText("Icon").length).toBe(5);
    expect(screen.getAllByLabelText(/ color$/).length).toBe(5);
  });

  it("toggles the shared bordered chip", () => {
    const { onChange } = renderEditor();
    fireEvent.click(screen.getByRole("switch", { name: "Bordered chip" }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ bordered: true }),
    );
  });

  it("writes a per-state color without touching other states", () => {
    const { onChange } = renderEditor();
    const errorColor = screen.getByLabelText("Error color");
    fireEvent.input(errorColor, { target: { value: "#123456" } });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        error: { icon: DEFAULT_TAB_INDICATORS.error.icon, color: "#123456" },
        permission: DEFAULT_TAB_INDICATORS.permission,
      }),
    );
  });

  it("adjusts the shared background opacity when bordered", () => {
    const { onChange } = renderEditor({ bordered: true });
    const slider = screen.getByLabelText("Background opacity");
    fireEvent.change(slider, { target: { value: "40" } });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ bgOpacity: 40 }),
    );
  });

  it("lists the states as a State | Icon | Color table", () => {
    renderEditor();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["State", "Icon", "Color"]);
    expect(screen.getAllByRole("row")).toHaveLength(6);
  });

  it("disables background opacity without a bordered chip", () => {
    renderEditor({ bordered: false });
    expect(screen.getByLabelText<HTMLInputElement>("Background opacity").disabled).toBe(true);
    expect(screen.getByText("Applies only with a bordered chip.")).toBeTruthy();
  });

  // The shipped default "MessageCircleQuestion" is wider than the picker's
  // column. jsdom has no layout, so the layout contract is asserted.
  it("clips a long icon name instead of pushing the chevron out", () => {
    renderEditor();
    const label = screen.getByText("MessageCircleQuestion");
    expect(label.className).toContain("truncate");
    expect(label.parentElement?.className).toContain("min-w-0");

    const chevron = screen
      .getAllByLabelText("Icon")[2]
      .querySelector("svg:last-of-type");
    expect(chevron?.getAttribute("class")).toContain("shrink-0");
  });
});
