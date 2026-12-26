import { describe, expect, test } from "bun:test";
import { catalogPath, catalogUrl } from "../src/lib/catalogo-dominios";

const domain = { slug: "joyeria-lily", canonicalHost: "joyerialily3d.com" };
describe("Dominios independientes de catálogo", () => {
  test("la portada muestra Lily sin slug visible", () => {
    expect(catalogPath("/", domain.slug, "input")).toBe("/joyeria-lily/");
    expect(catalogPath("/joyeria-lily/", domain.slug, "output")).toBe("/");
  });
  test("productos, categorías y colecciones conservan rutas sin slug", () => {
    for (const path of ["/anillo-oro", "/categoria/anillos", "/coleccion/bodas"]) {
      const internal = catalogPath(path, domain.slug, "input");
      expect(internal).toBe(`/joyeria-lily${path}`);
      expect(catalogPath(internal, domain.slug, "output")).toBe(path);
    }
  });
  test("no duplica el slug en rutas antiguas ni elimina otros prefijos", () => {
    expect(catalogPath("/joyeria-lily/anillo", domain.slug, "input")).toBe("/joyeria-lily/anillo");
    expect(catalogPath("/joyeria-lily-otra/anillo", domain.slug, "output")).toBe("/joyeria-lily-otra/anillo");
  });
  test("canonical y enlaces compartidos de Lily usan su dominio sin www", () => {
    expect(catalogUrl("/joyeria-lily", domain)).toBe("https://joyerialily3d.com/");
    expect(catalogUrl("/joyeria-lily/anillo", domain)).toBe("https://joyerialily3d.com/anillo");
  });
  test("Taller del Joyero conserva sus rutas", () => {
    expect(catalogUrl("/joyeria-lily")).toBe("https://www.tallerdeljoyero.com/joyeria-lily");
  });
  test("sitemap, robots y llamadas de la plataforma siguen accesibles", () => {
    for (const path of ["/sitemap.xml", "/robots.txt", "/api/public/test", "/_serverFn/id", "/assets/image.png"]) {
      expect(catalogPath(path, domain.slug, "input")).toBe(path);
    }
  });
});