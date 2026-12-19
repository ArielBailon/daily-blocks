import { describe, expect, it } from "vitest";
import { APP_RULES, classifyWindow, pageTitle } from "./kairos-rules";

const classify = (app: string, title = "", domain: string | null = null) =>
  classifyWindow({ app, title, domain })?.path.join(" > ") ?? null;
const chrome = (title: string, domain: string | null = null) =>
  classify("chrome.exe", `${title} - Google Chrome`, domain);

describe("apps", () => {
  it.each([
    ["TFTClient-Win64-Shipping.exe", "Media > Games"],
    ["League of Legends.exe", "Media > Games"],
    ["LeagueClientUx.exe", "Media > Games"],
    ["Riot Client.exe", "Media > Games"],
    ["SlayTheSpire2.exe", "Media > Games"],
    ["steam.exe", "Media > Games"],
    ["steamwebhelper.exe", "Media > Games"],
    ["warp.exe", "Work > Programming"],
    ["WindowsTerminal.exe", "Work > Programming"],
    // As the phone names them.
    ["X", "Media > Social Media"],
    ["LinkedIn", "Work > Jobs"],
  ])("%s is %s", (app, path) => {
    expect(classify(app)).toBe(path);
  });

  it("leaves the rest to ActivityWatch", () => {
    for (const app of ["Code.exe", "claude.exe", "explorer.exe", "Xbox"]) {
      expect(classify(app)).toBeNull();
    }
  });

  it("only reads sites in the browser", () => {
    expect(classify("Code.exe", "youtube - YouTube", "youtube.com")).toBeNull();
  });
});

describe("sites", () => {
  it("uses the domain when the title does not name the site", () => {
    expect(chrome("Ejercicio 1 - Variables", "w3schools.com")).toBe("Work > Learning");
    expect(chrome("Mi artefacto · Tablero", "claude.ai")).toBe("Work > Programming");
    expect(chrome("Consola", "us-east-2.console.aws.amazon.com")).toBe("Work > Programming");
    expect(chrome("API", "127.0.0.1:8000")).toBe("Work > Programming");
    expect(chrome("Feed", "linkedin.com")).toBe("Work > Jobs");
  });

  it("matches whole domains only", () => {
    expect(chrome("Algo", "notgithub.com")).toBeNull();
    expect(chrome("Algo", "netflix.com")).toBeNull();
  });

  it.each([
    ["Inicio / X", "Media > Social Media"],
    ['Alguien en X: "Claude Code y GitHub" / X', "Media > Social Media"],
    ['Alguien on X: "hola', "Media > Social Media"],
    ["canal - Twitch", "Media > Video"],
    ["¡canal está directo en Twitch!", "Media > Video"],
    ["canal Live Stream - Watch Live on KICK", "Media > Video"],
    ["Una serie Capitulo 1 - ManhwaWeb", "Media > Comics"],
    ["Best TFT Comps Guide", "Media > Games"],
    ["W3Schools Exercise", "Work > Learning"],
    ["(2) Feed | LinkedIn", "Work > Jobs"],
    ["Empleos para ti | Get on Board", "Work > Jobs"],
    ["Entrar · Kairos", "Work > Programming"],
  ])("without a domain, %s is %s", (title, path) => {
    expect(chrome(title)).toBe(path);
  });

  it("knows nothing about other pages", () => {
    expect(chrome("Nueva pestaña", "newtab")).toBeNull();
    expect(chrome("receta de pan - Buscar con Google", "google.com")).toBeNull();
  });
});

describe("YouTube by title", () => {
  it.each([
    "FastAPI Full Course for Beginners",
    "Intro to CI/CD",
    "System Design in One Hour",
    "LLM Zoomcamp: Week 1",
    "How to use Claude Code",
    "3Blue1Brown",
  ])("%s is learning", (title) => {
    expect(chrome(`${title} - YouTube`)).toBe("Work > Learning");
  });

  it.each([
    "A Strange Game Ending: Explained",
    "Learn TFT: a full course",
    "Una canción piano tutorial",
    "Un streamer reacciona a un curso de Python",
    "Tráiler de una película",
    "Un título sin pistas",
  ])("%s is distraction", (title) => {
    expect(chrome(`${title} - YouTube`, "youtube.com")).toBe("Media > Video");
  });

  it("counts YouTube itself as distraction", () => {
    expect(chrome("(5) YouTube")).toBe("Media > Video");
  });
});

describe("pageTitle", () => {
  it("drops the browser's name and the unread counter", () => {
    expect(pageTitle("(3) Inicio / X - Google Chrome")).toBe("Inicio / X");
    expect(pageTitle("Kairos")).toBe("Kairos");
  });
});

describe("APP_RULES", () => {
  it("fits the rules API: 500 characters per regex", () => {
    for (const [, rule] of APP_RULES) expect(rule.regex.length).toBeLessThanOrEqual(500);
  });
});
