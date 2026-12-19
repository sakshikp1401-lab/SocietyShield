// @vitest-environment jsdom
import { test, expect } from "vitest";
import { pageFromUrl, parseEmbed } from "../src/WorkspaceNav";
test("workspace routes survive a direct visit and unknown names use home", () => {
  history.replaceState(null, "", "/?page=profile");
  expect(pageFromUrl()).toBe("profile");
  history.replaceState(null, "", "/?page=connect");
  expect(pageFromUrl()).toBe("home");
  history.replaceState(null, "", "/?page=missing");
  expect(pageFromUrl()).toBe("home");
  history.replaceState(null, "", "/");
});
test("only the Google Maps embed endpoint can be saved", () => {
  const url = "https://www.google.com/maps/embed?pb=!1m2!2m3";
  expect(parseEmbed('<iframe src="' + url + '" width="400"></iframe>')).toBe(
    url,
  );
  expect(
    parseEmbed("https://other.example.invalid/maps/embed?pb=test"),
  ).toBeNull();
  expect(parseEmbed("https://www.google.com/maps/embed?pb=")).toBeNull();
  expect(parseEmbed("https://www.google.com/maps/search/?api=1")).toBeNull();
});
