// One per session, started by the CLI. The token in its environment is the session's identity; never take one as a parameter.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { PAGES_MCP_SERVER_NAME, requestShowPage } from './services/pages/link';

const INSTRUCTIONS =
  'OmniFex can show a local HTML page in its own tab beside this chat. Call show_page when the user asks to see or open ' +
  'a local .html file, or after you write a report, mockup or dashboard as HTML for them to look at. ' +
  'The page must be one self-contained file: inline its CSS and JavaScript and embed images and fonts as data: URLs, ' +
  'because it has no network access and cannot load other files. Links to websites do nothing. ' +
  'The tab reloads by itself when the file changes, so after an edit do not call show_page again. ' +
  'Opened in a plain browser client its scripts do not run, so keep the important content in the HTML itself.';

async function main(): Promise<void> {
  const socket = process.env.OMNIFEX_PAGES_SOCKET;
  const token = process.env.OMNIFEX_PAGES_TOKEN;
  if (!socket || !token) throw new Error('OMNIFEX_PAGES_SOCKET and OMNIFEX_PAGES_TOKEN are required');

  const server = new McpServer({ name: PAGES_MCP_SERVER_NAME, version: '1.0.0' }, { instructions: INSTRUCTIONS });
  server.registerTool(
    'show_page',
    {
      description: 'Show a local .html file to the user in an OmniFex tab. One tab per file: a file already open is refreshed.',
      inputSchema: {
        path: z.string().describe('Absolute path of the .html file.'),
        title: z.string().describe('Short tab title.'),
        icon: z.string().optional().describe('Lucide icon name, such as "map", "calendar" or "database".'),
      },
    },
    async ({ path, title, icon }) => {
      const reply = await requestShowPage(socket, token, { path, title, ...(icon === undefined ? {} : { icon }) });
      return reply.ok
        ? { content: [{ type: 'text' as const, text: `Showing "${reply.title}" in an OmniFex tab. It reloads when the file changes.` }] }
        : { isError: true, content: [{ type: 'text' as const, text: `Could not show the page: ${reply.error}` }] };
    },
  );
  await server.connect(new StdioServerTransport());
}

main().catch((err: unknown) => {
  process.stderr.write(`pages-mcp: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
