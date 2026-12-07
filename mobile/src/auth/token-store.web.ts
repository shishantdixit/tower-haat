/**
 * Browser stand-in for secure storage, used only when the app is previewed in a browser during
 * development; KBK ships as an Android and iPhone app.
 */
export const tokenStore = {
  get: async (key: string) => localStorage.getItem(key),
  set: async (key: string, value: string) => localStorage.setItem(key, value),
  remove: async (key: string) => localStorage.removeItem(key),
};
