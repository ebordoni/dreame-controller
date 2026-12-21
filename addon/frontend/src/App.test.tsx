import "@testing-library/jest-dom/vitest";
import { FamilyProvider } from "@ebordoni/family-ui";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";

beforeEach(() => {
  vi.stubGlobal("matchMedia", vi.fn().mockImplementation((query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("seleziona una stanza e invia soltanto i parametri previsti", async () => {
  const requests: { path: string; method: string; body: string | null }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    const method = init?.method ?? "GET";
    requests.push({ path, method, body: typeof init?.body === "string" ? init.body : null });
    const body = path.endsWith("/api/vacuums") ? [{
      entity_id: "vacuum.demo", state: "docked", mapKey: "demo", rooms: [{ id: 1, name: "Cucina" }],
      attributes: { friendly_name: "Robot di prova", fan_speed_list: ["Silenziosa", "Standard", "Forte"] },
    }] : path.endsWith("/defaults") ? { settings: { suctionLevel: 1, repeats: 1 } } : { ok: true };
    return { ok: true, json: async () => body };
  }));

  const user = userEvent.setup();
  render(<StrictMode><FamilyProvider env="test"><App /></FamilyProvider></StrictMode>);
  const room = await screen.findByRole("checkbox", { name: "Cucina" });
  expect(screen.queryByRole("img", { name: "Mappa corrente del robot" })).not.toBeInTheDocument();
  expect(requests.some(({ path }) => /\/map(?:\?|$)/.test(path))).toBe(false);
  expect(screen.getByRole("button", { name: "Pulisci 0 stanze" })).toBeDisabled();
  await user.click(room);
  expect(room).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Pulisci 1 stanza" }));
  await screen.findByText("Comando di pulizia inviato");
  await waitFor(() => expect(room).not.toBeChecked());
  const command = requests.find(({ path, method }) => path.endsWith("/clean-rooms") && method === "POST");
  expect(command && JSON.parse(command.body!)).toEqual({ rooms: [{ id: 1, suctionLevel: 1, repeats: 1 }] });
});

it("permette di passare dal tema scuro a quello chiaro e viceversa", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => [] })));
  const user = userEvent.setup();
  render(<FamilyProvider env="test" defaultColorScheme="dark"><App /></FamilyProvider>);
  await user.click(screen.getByRole("button", { name: "Attiva tema chiaro" }));
  expect(screen.getByRole("button", { name: "Attiva tema scuro" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Attiva tema scuro" }));
  expect(screen.getByRole("button", { name: "Attiva tema chiaro" })).toBeInTheDocument();
});

it("impedisce la pulizia delle stanze quando la configurazione del robot è incompatibile", async () => {
  const requests: { path: string; method: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    requests.push({ path, method: init?.method ?? "GET" });
    const body = path.endsWith("/api/vacuums") ? [{
      entity_id: "vacuum.demo", state: "docked", mapKey: "demo", rooms: [{ id: 1, name: "Cucina" }],
      attributes: { friendly_name: "Robot di prova", customized_cleaning: true },
    }] : path.endsWith("/defaults") ? { settings: { suctionLevel: 1, repeats: 1 } } : { ok: true };
    return { ok: true, json: async () => body };
  }));

  const user = userEvent.setup();
  render(<StrictMode><FamilyProvider env="test"><App /></FamilyProvider></StrictMode>);
  await user.click(await screen.findByRole("checkbox", { name: "Cucina" }));
  expect(screen.getByText(/Disattiva la pulizia personalizzata/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Pulisci 1 stanza" })).toBeDisabled();
  expect(requests.some(({ path, method }) => path.endsWith("/clean-rooms") && method === "POST")).toBe(false);
});
