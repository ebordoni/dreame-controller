import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@fontsource-variable/outfit";
import "@ebordoni/family-ui/styles.css";
import { localStorageColorSchemeManager } from "@mantine/core";
import { FamilyProvider } from "@ebordoni/family-ui";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <FamilyProvider defaultColorScheme="dark" colorSchemeManager={localStorageColorSchemeManager({ key: "dreame-controller-color-scheme" })}>
      <App />
    </FamilyProvider>
  </React.StrictMode>,
);
