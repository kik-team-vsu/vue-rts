import { createWebHistory, createRouter } from 'vue-router'

import IndexPage from './../components/pages/IndexPage.vue'
import GamePage from './../components/pages/GamePage.vue'
import EditorPage from './../components/pages/EditorPage.vue'

export const ROUTES = {
  INDEX: 'INDEX',
  GAME: 'GAME',
  EDITOR: 'EDITOR',
}

const routes = [
  {
    name: ROUTES.GAME,
    path: '/game',
    component: GamePage
  },
  {
    name: ROUTES.EDITOR,
    path: '/editor',
    component: EditorPage,
  },
  {
    name: ROUTES.INDEX,
    path: '/',
    component: IndexPage
  },
]

export const router = createRouter({
  history: createWebHistory('/'),
  routes,
})