import { contextBridge } from "electron";
//#region electron/preload.js
contextBridge.exposeInMainWorld("electronAPI", { platform: process.platform });
//#endregion
