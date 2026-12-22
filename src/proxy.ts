import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, parseAdminRole } from "@/lib/admin-cookie";
import { isMarketingHost, MARKETING_SITE_URL } from "@/lib/marketing";
import { PRIVACY_PATH } from "@/lib/privacy-policy";

/**
 * In production a salon's host serves only that salon. The marketing pages
 * and the owner panel belong to bezpoziva.rs; vercel.app addresses keep
 * everything so previews stay usable.
 */
const isSalonOnlyHost = (host: string) =>
  process.env.VERCEL_ENV === "production" &&
  !host.split(":")[0].toLowerCase().endsWith(".vercel.app");

const toMarketing = (path: string) =>
  NextResponse.redirect(`${MARKETING_SITE_URL.replace(/\/$/, "")}${path}`);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/site/teren" || pathname.startsWith("/site/teren/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(/^\/site\/teren/, "/teren") || "/teren";
    return NextResponse.redirect(url);
  }

  if (
    pathname.startsWith("/admin/") &&
    !parseAdminRole(request.cookies.get(ADMIN_COOKIE)?.value)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const host = request.headers.get("host") ?? "";
  if (!isMarketingHost(host)) {
    if (isSalonOnlyHost(host)) {
      if (pathname === "/site" || pathname.startsWith("/site/")) {
        return toMarketing(pathname.replace(/^\/site/, "") || "/");
      }
      if (pathname === "/teren" || pathname.startsWith("/teren/")) {
        return toMarketing(pathname);
      }
    }
    return NextResponse.next();
  }

  if (pathname === "/site" || pathname.startsWith("/site/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(/^\/site/, "") || "/";
    return NextResponse.redirect(url, 308);
  }

  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api") ||
    pathname === "/teren" ||
    pathname.startsWith("/teren/")
  ) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  if (pathname === "/" || pathname === "") {
    url.pathname = "/site";
  } else if (
    pathname === PRIVACY_PATH ||
    pathname === "/kontakt" ||
    pathname.startsWith("/kontakt/")
  ) {
    url.pathname = `/site${pathname}`;
  } else {
    return NextResponse.next();
  }

  const response = NextResponse.rewrite(url);
  response.headers.set("x-bezpoziva-site", "1");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
