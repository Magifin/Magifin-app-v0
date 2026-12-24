/** An answer of the server that is not a success, with a message that can be shown */
export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

/** Calls our own server. Every failure becomes an error with a message in plain words. */
export async function requestJson<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, {
      method,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    })
  } catch {
    throw new RequestError("Pas de connexion. Vérifiez votre accès à Internet, puis réessayez.", 0)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    throw new RequestError(data?.error ?? "Une erreur est survenue. Veuillez réessayer.", res.status)
  }
  return data
}
