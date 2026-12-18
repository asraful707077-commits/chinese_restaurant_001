let customerToken: string | null = null;
let adminToken: string | null = null;

export function setCustomerToken(token: string | null) {
  customerToken = token;
}

export function getCustomerToken(): string | null {
  return customerToken;
}

export function setAdminToken(token: string | null) {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: 'customer' | 'admin' | 'none' } = {}
): Promise<T> {
  const { auth = 'none', headers, ...rest } = options;
  const reqHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };

  if (rest.body && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const token = auth === 'admin' ? adminToken : auth === 'customer' ? customerToken : customerToken;
  if (token && auth !== 'none') {
    reqHeaders['Authorization'] = `Bearer ${token}`;
  } else if (auth === 'none' && customerToken && path.startsWith('/api/orders')) {
    reqHeaders['Authorization'] = `Bearer ${customerToken}`;
  }

  const res = await fetch(path, {
    ...rest,
    headers: reqHeaders,
  });

  const contentType = res.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}
