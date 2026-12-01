import { createApp } from "../server";

let cachedAppPromise: Promise<any> | null = null;

export default async function handler(req: any, res: any) {
  if (!cachedAppPromise) {
    cachedAppPromise = createApp({ skipVite: true, skipListen: true }).then((ctx) => ctx.app);
  }
  const app = await cachedAppPromise;
  return app(req, res);
}
