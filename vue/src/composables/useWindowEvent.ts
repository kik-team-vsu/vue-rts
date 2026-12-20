import { onMounted, onUnmounted } from 'vue'

export const useWindowEvent = <K extends keyof WindowEventMap>(name: K, handler: (event: WindowEventMap[K]) => void) => {
  onMounted(() => window.addEventListener(name, handler))
  onUnmounted(() => window.removeEventListener(name, handler))
}
