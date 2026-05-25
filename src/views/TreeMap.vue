<script setup>
import { ref } from 'vue'
import { VueFlow, useVueFlow } from '@vue-flow/core'
import { useRouter } from 'vue-router'

const router = useRouter()

function changeScreen(name) {
  router.push({name: name})
}

// Importação obrigatória dos estilos do Vue Flow
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'

// Inicializando ferramentas do Vue Flow (caso precise utilitários no futuro)
const { findNode } = useVueFlow()

// Estado inicial: Começa com um bloco central
const nodes = ref([
  {
    id: 'node-1',
    type: 'custom', // Indica que vai usar o template customizado acima
    label: 'Bloco Inicial',
    position: { x: 250, y: 150 },
    data: { label: 'Bloco Inicial' },
  },
])

const edges = ref([])

// Função mágica para adicionar o bloco e conectar
const addConnectedNode = (parentId) => {
  // 1. Encontra o bloco pai para saber a posição atual dele
  const parentNode = nodes.value.find((n) => n.id === parentId)
  if (!parentNode) return

  // 2. Cria um ID único para o novo bloco
  const newId = `node-${Date.now()}`

  // 3. Define a posição do novo bloco (um pouco abaixo e para a direita do pai)
  const newPosition = {
    x: parentNode.position.x + 250, // Afastado na horizontal
    y: parentNode.position.y + 100, // Afastado na vertical
  }

  // 4. Adiciona o novo bloco à lista
  nodes.value.push({
    id: newId,
    type: 'custom',
    position: newPosition,
    data: { label: `Bloco ${nodes.value.length + 1}` },
  })

  // 5. Cria a linha (edge) conectando o pai ao novo bloco
  edges.value.push({
    id: `edge-${parentId}-${newId}`,
    source: parentId,
    target: newId,
    animated: true, // Deixa a linha com aquele efeito correndo (opcional)
    style: { stroke: '#42b883', strokeWidth: 3 }, // Cor verde do Vue
  })
}
</script>

<template>
  <div class="canvas-container">
    <button class="close-btn" @click="changeScreen('home')">X</button>
    <VueFlow
        v-model:nodes="nodes"
        v-model:edges="edges"
        :fit-view-on-init="true"
    >
      <template #node-custom="{ id, data }">
        <div class="custom-node">
          <div class="node-content">
            {{ data.label }}
          </div>

          <button class="add-btn" @click.stop="addConnectedNode(id)">+</button>
        </div>
      </template>
    </VueFlow>
  </div>
</template>

<style scoped>

.close-btn {
  position: fixed;
  top: 10px;
  left: 10px;
  z-index: 100;
}
.close-btn:hover {
  cursor: pointer;
}

/* Container ocupa a tela inteira como o Figma */
.canvas-container {
  width: 100vw;
  height: 100vh;
  background-color: #1a1a1a; /* Fundo escuro estilo editor */
}

/* Estilização do seu bloco customizado */
.custom-node {
  background: #ffffff;
  border: 2px solid #42b883;
  border-radius: 8px;
  padding: 15px 30px;
  min-width: 150px;
  text-align: center;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
  position: relative;
  color: #333;
  font-family: sans-serif;
}

.node-content {
  font-weight: bold;
}

/* O botão de "+" posicionado na borda do bloco */
.add-btn {
  position: absolute;
  bottom: -15px;
  left: 50%;
  transform: translateX(-50%);
  background: #42b883;
  color: white;
  border: none;
  border-radius: 50%;
  width: 30px;
  height: 30px;
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.3);
  transition: transform 0.2s;
}

.add-btn:hover {
  transform: translateX(-50%) scale(1.2);
  background: #33a06f;
}
</style>