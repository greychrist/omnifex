import { registerHooks } from 'node:module';

import { load, resolve } from './ts-resolve.mjs';

registerHooks({ resolve, load });
