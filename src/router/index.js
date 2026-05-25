// src/router/index.js
import { createRouter, createWebHashHistory } from 'vue-router'
import Chat from '../views/Chat.vue'
import TreeMap from '../views/TreeMap.vue' // A tela do canvas que criamos antes!

const routes = [
    {
        path: '/',
        name: 'home',
        component: Chat
    },
    {
        path: '/tree',
        name: 'tree',
        component: TreeMap
    }
]

const router = createRouter({
    // MUITO IMPORTANTE: Use WebHashHistory em vez de WebHistory
    history: createWebHashHistory(),
    routes
})

export default router