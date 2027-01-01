import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it, vi } from "vitest";

it("shows only the selected image and navigates independently in each carousel", async () => {
  vi.resetModules();
  const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
  const css = readFileSync(resolve(process.cwd(), "styles.css"), "utf8");
  const main = html.match(/<main>[\s\S]*?<\/main>/)?.[0];
  expect(main).toBeTruthy();
  document.head.innerHTML = "";
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  document.body.innerHTML = main;

  await import("../script.js");
  document.dispatchEvent(new Event("DOMContentLoaded"));

  const carousels = [
    ...document.querySelectorAll(".product-carousel, .gallery-carousel"),
  ];
  expect(carousels).toHaveLength(7);
  for (const carousel of carousels) {
    const images = [...carousel.querySelectorAll(".carousel-image")];
    const dots = [...carousel.querySelectorAll(".carousel-dot")];
    const check = (active) => {
      images.forEach((image, i) => {
        expect(image.hidden).toBe(i !== active);
        expect(getComputedStyle(image).display === "none").toBe(i !== active);
        expect(dots[i].classList.contains("active")).toBe(i === active);
      });
    };

    check(0);
    carousel.querySelector(".carousel-next").click();
    check(1);
    carousel.querySelector(".carousel-prev").click();
    check(0);
    carousel.querySelector(".carousel-prev").click();
    check(images.length - 1);
    carousel.querySelector(".carousel-next").click();
    check(0);
    dots[1].click();
    check(1);
    // The next carousel must remain on its first image until used.
    const next = carousels[carousels.indexOf(carousel) + 1];
    if (next) expect(next.querySelector(".carousel-image").hidden).toBe(false);
  }
});
