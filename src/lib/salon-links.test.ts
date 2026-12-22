import { expect, it } from "vitest";
import {
  instagramName,
  normalizeGoogleReview,
  normalizeInstagram,
  salonLinksFromRow,
} from "@/lib/salon-links";

it("takes an Instagram profile however it is written", () => {
  const url = "https://www.instagram.com/studio.luna/";
  for (const value of [
    "@studio.luna",
    " studio.luna ",
    "instagram.com/studio.luna",
    "https://www.instagram.com/studio.luna/?hl=sr",
    "http://m.instagram.com/studio.luna/reels/",
  ]) {
    expect(normalizeInstagram(value)).toBe(url);
  }
  expect(instagramName(url)).toBe("@studio.luna");
  expect(normalizeInstagram("")).toBe("");
  for (const value of [
    "https://evil.example/studio",
    "https://instagram.com.evil.example/a",
    "javascript:alert(1)",
    "studio luna",
    "https://instagram.com/",
  ]) {
    expect(normalizeInstagram(value)).toBeNull();
  }
});

it("takes only Google's own links for a review", () => {
  expect(normalizeGoogleReview("g.page/r/Cabc/review")).toBe(
    "https://g.page/r/Cabc/review",
  );
  expect(normalizeGoogleReview("http://search.google.com/local/writereview?placeid=x")).toBe(
    "https://search.google.com/local/writereview?placeid=x",
  );
  expect(normalizeGoogleReview("https://maps.app.goo.gl/abc")).toBe(
    "https://maps.app.goo.gl/abc",
  );
  for (const value of ["https://google.com.evil.example/", "javascript:alert(1)", "https://a@evil.example/"]) {
    expect(normalizeGoogleReview(value)).toBeNull();
  }
  expect(
    salonLinksFromRow({ instagram_url: "https://evil.example", google_review_url: null }),
  ).toEqual({ instagramUrl: "", googleReviewUrl: "" });
});
