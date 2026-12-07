import Constants from 'expo-constants';

/** The API's address: EXPO_PUBLIC_API_URL for a build, else app.json's extra.apiUrl. */
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  'https://kbk-haat.runasp.net'
).replace(/\/$/, '');

/** An API failure. `message` is the problem's `detail`, written for people, shown as is. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type TokenSource = {
  accessToken: () => string | null;
  /** Renews the access token; resolves true when a new one is in place. */
  refresh: () => Promise<boolean>;
};

let tokens: TokenSource = { accessToken: () => null, refresh: async () => false };

/** The session module plugs itself in here, so the client never imports it. */
export function setTokenSource(source: TokenSource): void {
  tokens = source;
}

type Options = { auth?: boolean; retry?: boolean };

async function request<T>(method: string, path: string, body?: unknown, options: Options = {}): Promise<T> {
  const { auth = true, retry = true } = options;
  const headers: Record<string, string> = { Accept: 'application/json', 'X-KBK-Client': 'app' };
  const token = auth ? tokens.accessToken() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(API_URL + path, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'No internet connection. Check your network and try again.');
  }

  if (response.status === 401 && auth && retry && (await tokens.refresh())) {
    return request<T>(method, path, body, { auth, retry: false });
  }
  if (!response.ok) {
    throw new ApiError(response.status, await problemDetail(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function problemDetail(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as { detail?: string; title?: string };
    if (problem.detail) {
      return problem.detail;
    }
  } catch {
    // Not problem details; fall through to a general message.
  }
  if (response.status === 429) {
    return 'Too many tries. Please wait a minute and try again.';
  }
  if (response.status >= 500) {
    return 'Something went wrong on our side. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}

export const api = {
  get: <T>(path: string, options?: Options) => request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: Options) => request<T>('POST', path, body, options),
  put: <T>(path: string, body?: unknown, options?: Options) => request<T>('PUT', path, body, options),
  delete: <T>(path: string, options?: Options) => request<T>('DELETE', path, undefined, options),
  /** Sends a photo picked on the phone as multipart form data, field "file". */
  upload: <T>(path: string, file: { uri: string; mimeType?: string }) => {
    const form = new FormData();
    form.append('file', {
      uri: file.uri,
      name: 'photo.jpg',
      type: file.mimeType ?? 'image/jpeg',
    } as unknown as Blob);
    return request<T>('POST', path, form);
  },
};

/** A readable message for any error, for showing under a form or in an alert. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : 'Something went wrong. Please try again.';
}
