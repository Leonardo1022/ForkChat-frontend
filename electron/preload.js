import { contextBridge, ipcRenderer } from 'electron'

// Expõe funções seguras para o Vue via window.electronAPI
contextBridge.exposeInMainWorld('electronAPI', {
    // Exemplo: você pode expor chamadas ao backend aqui
    platform: process.platform,
})