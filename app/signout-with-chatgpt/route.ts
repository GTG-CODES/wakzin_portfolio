import {
  clearOwnerSessionCookie,
  isSecureRequest,
  safeReturnTo,
  sameOriginRequest,
} from "../chatgpt-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  return signOut(safeReturnTo(url.searchParams.get("return_to")), request);
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) {
    return new Response("This request was blocked.", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }
  let returnTo = "/";
  try {
    const form = await request.formData();
    returnTo = safeReturnTo(
      typeof form.get("return_to") === "string"
        ? String(form.get("return_to"))
        : "/",
    );
  } catch {
    returnTo = "/";
  }
  return signOut(returnTo, request);
}

function signOut(returnTo: string, request: Request): Response {
  return new Response(null, {
    status: 303,
    headers: {
      Location: returnTo,
      "Cache-Control": "no-store",
      "Set-Cookie": clearOwnerSessionCookie(isSecureRequest(request)),
    },
  });
}
