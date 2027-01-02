export interface PageAccount {
  name: string;
  color?: string | null;
  icon?: string | null;
}

/** The CLI session that last showed the page. */
export interface PageSession {
  id: string;
  projectPath: string;
}

export interface PageInfo {
  id: string;
  title: string;
  icon: string | null;
  account: PageAccount | null;
  /** Strictly increasing across pages, so a client can ask what it missed. */
  shownAt: number;
}

export interface PageContent {
  page: PageInfo;
  html: string | null;
  /** `path` with the home folder as `~`. For display: a page is always asked for by id. */
  location: string;
  /** The full path, for Finder and the browser on the Mac. */
  path: string;
  session: PageSession | null;
  /** Of the account that showed the page; its chosen browser opens it. */
  configDir: string;
  problem: 'missing' | 'empty' | 'too-large' | 'not-allowed' | null;
}

export interface PageShown {
  page: PageInfo;
  focus: boolean;
}
