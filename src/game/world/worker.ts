import type { AtlasInfo } from './buildings.ts';
import { buffers, Generator, type Level } from './gen.ts';
import { Layout } from './Layout.ts';

export type Job = { atlas: AtlasInfo; url: string } | { i: number; j: number; level: Level };
const roads = new Layout();
let gen: Generator | null = null;
const send = self as unknown as { postMessage(m: unknown, t: ArrayBuffer[]): void };

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  try {
    if ('atlas' in data) {
      gen = new Generator(data.atlas, data.url, roads);
      const pack = gen.resident();
      send.postMessage({ resident: pack }, buffers(pack));
      return;
    }
    const pack = await gen!.chunk(data.i, data.j, data.level);
    send.postMessage({ ...data, pack }, buffers(pack));
  } catch (e) {
    send.postMessage({ ...('i' in data ? data : {}), error: String((e as Error)?.stack ?? e) }, []);
  }
};
