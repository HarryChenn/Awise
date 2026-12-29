import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import pkg from './package.json' with { type: 'json' };

/** 用到的字体和程序库的许可文件，合成一份 licenses.txt 随网站发布 */
const licenses = () =>
  Object.keys(pkg.dependencies)
    .map((n) => `${n}\n${'='.repeat(n.length)}\n${readFileSync(`node_modules/${n}/LICENSE`, 'utf8').trim()}\n`)
    .join('\n\n');

/** 分享卡片里要写全的网址：仓库叫什么，GitHub Pages 的地址就是什么 */
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'HarryChenn/Awise').split('/');
const SITE = `https://${owner.toLowerCase()}.github.io/${repo}/`;
/** 是哪次提交发布的，tools/look.mjs 靠它认出线上换成新版了没有 */
const BUILD = process.env.GITHUB_SHA?.slice(0, 7) ?? 'local';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'awise',
      transformIndexHtml: (h: string) => h.replaceAll('%SITE%', SITE).replaceAll('%BUILD%', BUILD),
      generateBundle(this: { emitFile(f: { type: 'asset'; fileName: string; source: string }): unknown }) {
        this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: licenses() });
      },
    } as never,
  ],
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
});
