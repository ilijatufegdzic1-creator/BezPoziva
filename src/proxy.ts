import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, parseAdminRole } from "@/lib/admin-session";
import { isMarketingHost } from "@/lib/marketing";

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

  if (!isMarketingHost(request.headers.get("host") ?? "")) {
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
  } else if (pathname === "/kontakt" || pathname.startsWith("/kontakt/")) {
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
