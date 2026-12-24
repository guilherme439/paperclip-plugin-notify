// A page for React to draw on. Import it before anything that imports React.
import { JSDOM } from "jsdom";

const { window } = new JSDOM("<!doctype html>", { url: "https://paperclip.example.com/" });

Object.assign(globalThis, { window, document: window.document, HTMLElement: window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
