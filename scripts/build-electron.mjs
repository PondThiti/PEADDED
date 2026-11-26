import { build, context } from 'esbuild';
import { rmSync } from 'node:fs';

export const options = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: false,
  external: ['electron'],
  outdir: 'dist-electron',
  entryPoints: {
    main: 'src/main/index.ts',
    preload: 'src/preload/index.ts',
  },
  logLevel: 'info',
};

if (process.argv[1]?.endsWith('build-electron.mjs')) {
  rmSync('dist-electron', { recursive: true, force: true });
  if (process.argv.includes('--watch')) {
    const ctx = await context(options);
    await ctx.watch();
  } else {
    await build(options);
  }
}
