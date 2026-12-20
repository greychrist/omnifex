// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { TabDensityControl } from "../TabDensityControl";

afterEach(() => { cleanup(); });

describe("TabDensityControl", () => {
  it("marks the active density as checked in a named radio group", () => {
    render(<TabDensityControl density="expanded" onChange={vi.fn()} />);
    expect(screen.getByRole("radiogroup", { name: "Tab strip" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Expanded" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "Compact" }).getAttribute("aria-checked")).toBe("false");
  });

  it("reports the density the user picked", () => {
    const onChange = vi.fn();
    render(<TabDensityControl density="expanded" onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Compact" }));
    expect(onChange).toHaveBeenCalledWith("compact");
  });

  it("reports expanded when switching back", () => {
    const onChange = vi.fn();
    render(<TabDensityControl density="compact" onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Expanded" }));
    expect(onChange).toHaveBeenCalledWith("expanded");
  });
});
