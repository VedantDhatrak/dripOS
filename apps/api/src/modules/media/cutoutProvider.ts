import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { env } from '../../config/env';
import { logger } from '../../config/logger';

const require = createRequire(import.meta.url);
const imglyEntryPath = require.resolve('@imgly/background-removal-node');
const imglyDistDir = path.dirname(imglyEntryPath);
const IMGLY_PUBLIC_PATH = `${pathToFileURL(imglyDistDir).href}/`;
const IMGLY_MODULE_URL = pathToFileURL(
  path.join(imglyDistDir, 'index.mjs')
).href;

/**
 * Isolated child-process script so @imgly/background-removal-node's bundled
 * libvips/GLib never collides with apps/api's sharp@0.35 on Windows, and
 * inference RAM is released back to the OS as soon as each cutout completes.
 */
const IMGLY_WORKER_SCRIPT = `
import { removeBackground } from ${JSON.stringify(IMGLY_MODULE_URL)};

const chunks = [];
for await (const chunk of process.stdin) {
  chunks.push(chunk);
}
const inputBuffer = Buffer.concat(chunks);
const mimeType = process.env.DRIPOS_MIME_TYPE || 'image/webp';
const publicPath = process.env.DRIPOS_PUBLIC_PATH;

const blob = new Blob([new Uint8Array(inputBuffer)], { type: mimeType });
const outBlob = await removeBackground(blob, {
  publicPath,
  model: 'medium',
  output: { format: 'image/png' },
});
const outBuffer = Buffer.from(await outBlob.arrayBuffer());
process.stdout.write(outBuffer);
`;

export interface BackgroundRemoverProvider {
  readonly name: string;
  removeBackground(input: {
    buffer: Buffer;
    mimeType: string;
  }): Promise<Buffer>;
}

/**
 * Local ONNX background removal running in an isolated Node.js child process.
 * Free and private; ideal on local PCs or 1GB-2GB+ RAM servers.
 */
export class ImglyBackgroundRemover implements BackgroundRemoverProvider {
  readonly name = 'imgly-local';

  async removeBackground(input: {
    buffer: Buffer;
    mimeType: string;
  }): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const child = spawn(
        process.execPath,
        ['--input-type=module', '-e', IMGLY_WORKER_SCRIPT],
        {
          stdio: ['pipe', 'pipe', 'pipe'],
          env: {
            ...process.env,
            DRIPOS_MIME_TYPE: input.mimeType || 'image/webp',
            DRIPOS_PUBLIC_PATH: IMGLY_PUBLIC_PATH,
          },
        }
      );

      const stdoutChunks: Buffer[] = [];
      const stderrChunks: Buffer[] = [];

      child.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
      child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

      child.on('error', (err) => {
        reject(new Error(`Cutout worker spawn failed: ${err.message}`));
      });

      child.on('close', (code) => {
        if (code !== 0) {
          const stderrText = Buffer.concat(stderrChunks).toString('utf8').trim();
          reject(
            new Error(
              `Cutout worker exited with code ${code}: ${stderrText.slice(-300)}`
            )
          );
          return;
        }
        const out = Buffer.concat(stdoutChunks);
        if (out.byteLength === 0) {
          reject(new Error('Cutout worker returned empty output'));
          return;
        }
        resolve(out);
      });

      child.stdin.write(input.buffer);
      child.stdin.end();
    });
  }
}

/**
 * Remote remove.bg API provider for low-RAM (e.g. 512MB) cloud deployments.
 */
export class RemoveBgProvider implements BackgroundRemoverProvider {
  readonly name = 'remove.bg';

  constructor(private readonly apiKey: string) {}

  async removeBackground(input: {
    buffer: Buffer;
    mimeType: string;
  }): Promise<Buffer> {
    const form = new FormData();
    const blob = new Blob([new Uint8Array(input.buffer)], {
      type: input.mimeType || 'image/webp',
    });
    form.append('image_file', blob, 'garment.webp');
    form.append('size', 'auto');

    const res = await fetch('https://api.remove.bg/v1.0/removebg', {
      method: 'POST',
      headers: {
        'X-Api-Key': this.apiKey,
      },
      body: form,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `remove.bg API returned HTTP ${res.status}: ${errText.slice(0, 160)}`
      );
    }

    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }
}

/**
 * Deterministic transparent PNG cutout for Vitest integration tests.
 */
export class MockBackgroundRemover implements BackgroundRemoverProvider {
  readonly name = 'mock-cutout';

  async removeBackground(): Promise<Buffer> {
    return sharp({
      create: {
        width: 16,
        height: 16,
        channels: 4,
        background: { r: 24, g: 48, b: 96, alpha: 0 },
      },
    })
      .composite([
        {
          input: await sharp({
            create: {
              width: 8,
              height: 8,
              channels: 4,
              background: { r: 24, g: 48, b: 96, alpha: 1 },
            },
          })
            .png()
            .toBuffer(),
          top: 4,
          left: 4,
        },
      ])
      .png()
      .toBuffer();
  }
}

export function getCutoutProvider(): BackgroundRemoverProvider | null {
  if (env.NODE_ENV === 'test') {
    return new MockBackgroundRemover();
  }

  if (env.CUTOUT_PROVIDER === 'disabled') {
    logger.info('Background removal cutouts are disabled (CUTOUT_PROVIDER=disabled)');
    return null;
  }

  if (env.CUTOUT_PROVIDER === 'removebg') {
    if (!env.REMOVE_BG_API_KEY) {
      logger.warn(
        'CUTOUT_PROVIDER=removebg selected but REMOVE_BG_API_KEY is missing; disabling cutouts'
      );
      return null;
    }
    logger.info('Initialized RemoveBgProvider for background cutouts');
    return new RemoveBgProvider(env.REMOVE_BG_API_KEY);
  }

  logger.info('Initialized ImglyBackgroundRemover (local ONNX) for cutouts');
  return new ImglyBackgroundRemover();
}
