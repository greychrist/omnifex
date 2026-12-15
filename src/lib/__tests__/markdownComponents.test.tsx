// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, cleanup, screen, fireEvent, waitFor } from "@testing-library/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// useTheme() throws without a ThemeProvider.
vi.mock("@/hooks", () => ({
  useTheme: () => ({ theme: "gray", setTheme: () => {}, isLoading: false }),
}));

vi.mock("@/components/diagram/MermaidBlock", () => ({
  MermaidBlock: ({ source, streaming }: { source: string; streaming?: boolean }) => (
    <div data-testid="mermaid-block" data-streaming={String(Boolean(streaming))}>{source}</div>
  ),
}));

const { openExternal, openPath } = vi.hoisted(() => ({
  openExternal: vi.fn(async () => {}),
  openPath: vi.fn(async () => {}),
}));
vi.mock("@/lib/platform", () => ({ platform: { isDesktop: true, openExternal, openPath } }));
const { openSignInLink } = vi.hoisted(() => ({ openSignInLink: vi.fn(async () => {}) }));
vi.mock("@/lib/signInBrowser", () => ({ openSignInLink }));

import { buildMarkdownComponents } from "../markdownComponents";
import { SessionActionsProvider, type SessionActions } from "@/contexts/SessionActionsContext";

afterEach(() => { cleanup(); });

describe("buildMarkdownComponents", () => {
  it("dispatches language-mermaid to MermaidBlock", () => {
    const Code = buildMarkdownComponents({}).code;
    render(<Code className="language-mermaid">{"flowchart LR\n A-->B\n"}</Code>);
    const block = screen.getByTestId("mermaid-block");
    expect(block.textContent).toBe("flowchart LR\n A-->B");
    expect(block.getAttribute("data-streaming")).toBe("false");
  });

  it("tells MermaidBlock the reply is still streaming", () => {
    const Code = buildMarkdownComponents({}, { streaming: true }).code;
    render(<Code className="language-mermaid">{"flowchart LR"}</Code>);
    expect(screen.getByTestId("mermaid-block").getAttribute("data-streaming")).toBe("true");
  });

  it("strips the prose <pre> around a mermaid fence", () => {
    const components = buildMarkdownComponents({});
    const { container } = render(
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {"```mermaid\nflowchart LR\n```"}
      </ReactMarkdown>,
    );
    expect(container.querySelector("pre")).toBeNull();
    expect(screen.getByTestId("mermaid-block")).toBeTruthy();
  });

  it("dispatches language-markdown to MarkdownBlock", () => {
    const components = buildMarkdownComponents({});
    const Code = components.code;
    const { container } = render(
      <Code className="language-markdown">{"# Heading"}</Code>,
    );
    expect(container.querySelector("h1")).toBeTruthy();
  });

  it("dispatches language-md to MarkdownBlock", () => {
    const components = buildMarkdownComponents({});
    const Code = components.code;
    const { container } = render(
      <Code className="language-md">{"# Heading"}</Code>,
    );
    expect(container.querySelector("h1")).toBeTruthy();
  });

  it("dispatches non-markdown languages to SyntaxHighlighter", () => {
    const components = buildMarkdownComponents({});
    const Code = components.code;
    const { container } = render(
      <Code className="language-typescript">{"const x = 1;"}</Code>,
    );
    expect(container.querySelector("h1")).toBeNull();
    expect(container.textContent).toContain("const x = 1;");
  });

  it("wraps tagged fences in card chrome (gray background, border)", () => {
    // The Claude syntax theme's background is transparent, and the prose <pre> is
    // stripped for tagged fences.
    const components = buildMarkdownComponents({});
    const Code = components.code;
    const { container } = render(
      <Code className="language-typescript">{"const x = 1;"}</Code>,
    );
    const wrapper = container.querySelector('[class*="bg-card"]');
    expect(wrapper).toBeTruthy();
    expect(wrapper?.className ?? "").toMatch(/\bborder\b/);
    expect(wrapper?.className ?? "").toMatch(/\brounded-md\b/);
  });

  it("renders tagged fences with a <pre> ancestor on <code> (lets .prose pre code reset fire)", () => {
    // <code> must sit in a <pre> so styles.css's `.prose pre code` reset fires.
    const components = buildMarkdownComponents({});
    const Code = components.code;
    const { container } = render(
      <Code className="language-typescript">{"const x = 1;\nconst y = 2;"}</Code>,
    );
    const wrapper = container.querySelector('[class*="bg-card"]');
    expect(wrapper).toBeTruthy();
    const code = wrapper?.querySelector("code");
    expect(code).toBeTruthy();
    expect(code?.closest("pre")).toBeTruthy();
  });

  it("does not wrap a markdown fence in a <pre> (no concentric card)", () => {
    // react-markdown wraps fences in <pre><code>, and prose styles <pre> as a card,
    // so the override passes through.
    const components = buildMarkdownComponents({});
    const md = "```markdown\n# Heading\n```\n";
    const { container } = render(
      <ReactMarkdown components={components}>{md}</ReactMarkdown>,
    );
    expect(container.querySelector("h1")).toBeTruthy();
    expect(container.querySelector("pre")).toBeNull();
  });

  it("preserves <pre> for untagged fenced code (whitespace not collapsed)", () => {
    const components = buildMarkdownComponents({});
    const md = "```\nline-one\nline-two\nline-three\n```\n";
    const { container } = render(
      <ReactMarkdown components={components}>{md}</ReactMarkdown>,
    );
    const pre = container.querySelector("pre");
    expect(pre).toBeTruthy();
    const code = pre?.querySelector("code");
    expect(code).toBeTruthy();
    expect(code?.textContent ?? "").toContain("line-one\nline-two\nline-three");
  });

  it("re-render with the same components prop preserves the inner code DOM node", () => {
    const components = buildMarkdownComponents({});
    const remarkPlugins = [remarkGfm];
    const md = "```typescript\nconst x = 1;\n```\n";
    const { container, rerender } = render(
      <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
        {md}
      </ReactMarkdown>,
    );
    const codeBefore = container.querySelector("code");
    expect(codeBefore).toBeTruthy();
    rerender(
      <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
        {md}
      </ReactMarkdown>,
    );
    const codeAfter = container.querySelector("code");
    expect(codeAfter).toBe(codeBefore);
  });

  it("renders code with no language as plain <code> (inline code path)", () => {
    const components = buildMarkdownComponents({});
    const Code = components.code;
    const { container } = render(<Code>{"plain text"}</Code>);
    const codeEl = container.querySelector("code");
    expect(codeEl).toBeTruthy();
    expect(container.querySelector("pre")).toBeNull();
    expect(container.textContent).toContain("plain text");
  });
});

describe("buildMarkdownComponents — copy buttons", () => {
  let writeText: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
  });

  const renderMd = (md: string) =>
    render(<ReactMarkdown components={buildMarkdownComponents({})}>{md}</ReactMarkdown>);

  it("copies an untagged fence exactly as written", async () => {
    const body = 'echo $((i*100/40)) "%%"\n  indented line';
    renderMd("```\n" + body + "\n```\n");
    fireEvent.click(screen.getByLabelText("Copy code"));
    await waitFor(() => { expect(writeText).toHaveBeenCalledWith(body); });
  });

  it("copies a tagged fence's source, not its highlighted markup", async () => {
    const body = "const x = 1;\nconst y = 2;";
    renderMd("```typescript\n" + body + "\n```\n");
    fireEvent.click(screen.getByLabelText("Copy code"));
    await waitFor(() => { expect(writeText).toHaveBeenCalledWith(body); });
  });

  it("says it copied", async () => {
    renderMd("```\nhello\n```\n");
    fireEvent.click(screen.getByLabelText("Copy code"));
    await waitFor(() => { expect(screen.getByTitle("Copied!")).toBeTruthy(); });
  });

  it("gives each fence its own button", () => {
    renderMd("```\none\n```\n\n```bash\ntwo\n```\n");
    expect(screen.getAllByLabelText("Copy code")).toHaveLength(2);
  });

  it("puts no button on inline code", () => {
    renderMd("Run `npm test` first.");
    expect(screen.queryByLabelText("Copy code")).toBeNull();
  });
});

describe("buildMarkdownComponents — links", () => {
  beforeEach(() => { openExternal.mockClear(); openPath.mockClear(); openSignInLink.mockClear(); });

  const session = { projectPath: "/Users/me/Repos/work/management", homeDir: "/Users/me", configDir: "/Users/me/.claude-work" } as SessionActions;
  const renderMd = (md: string, actions: SessionActions | null = session) =>
    render(
      <SessionActionsProvider value={actions}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={buildMarkdownComponents({})}>
          {md}
        </ReactMarkdown>
      </SessionActionsProvider>,
    );

  it("opens a web link in the session account's browser, not in the app window", () => {
    renderMd("[docs](https://example.com/x)");
    const link = screen.getByText("docs");
    const click = fireEvent.click(link);
    expect(click).toBe(false); // default navigation prevented
    expect(openSignInLink).toHaveBeenCalledWith("https://example.com/x", "/Users/me/.claude-work");
    expect(openPath).not.toHaveBeenCalled();
  });

  it("opens a web link outside a session with no account", () => {
    renderMd("[docs](https://example.com/x)", null);
    fireEvent.click(screen.getByText("docs"));
    expect(openSignInLink).toHaveBeenCalledWith("https://example.com/x", null);
  });

  it("opens an absolute file link in its default app", () => {
    renderMd("[draft](/Users/me/Repos/work/management/reports/draft.md)");
    const click = fireEvent.click(screen.getByText("draft"));
    expect(click).toBe(false);
    expect(openPath).toHaveBeenCalledWith(
      "/Users/me/Repos/work/management/reports/draft.md",
      "/Users/me/Repos/work/management",
    );
    expect(openSignInLink).not.toHaveBeenCalled();
  });

  it("hands a relative file link the session's project directory", () => {
    renderMd("[draft](reports/draft.md)");
    fireEvent.click(screen.getByText("draft"));
    expect(openPath).toHaveBeenCalledWith("reports/draft.md", "/Users/me/Repos/work/management");
  });

  it("opens a file link outside a session with no directory", () => {
    renderMd("[n](/tmp/n.md)", null);
    fireEvent.click(screen.getByText("n"));
    expect(openPath).toHaveBeenCalledWith("/tmp/n.md", undefined);
  });

  it("marks a file link with a file icon and a web link without one", () => {
    renderMd("[draft](reports/draft.md) and [docs](https://example.com)");
    expect(screen.getByText("draft").closest("a")?.querySelector("[data-file-link-icon]")).toBeTruthy();
    expect(screen.getByText("docs").closest("a")?.querySelector("[data-file-link-icon]")).toBeNull();
  });

  it("leaves in-page anchors alone", () => {
    renderMd("[top](#top)");
    const click = fireEvent.click(screen.getByText("top"));
    expect(click).toBe(true);
    expect(openPath).not.toHaveBeenCalled();
    expect(openSignInLink).not.toHaveBeenCalled();
  });
});
