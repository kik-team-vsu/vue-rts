<template>
  <div class="game-page">
    <GameField />
    <InfoPanel />
    <CommandPanel />
    <GameControls />
  </div>
</template>

<script setup lang="ts">
import CommandPanel from '@/components/game/CommandPanel.vue'
import GameControls from '@/components/game/GameControls.vue'
import GameField from '@/components/game/GameField.vue'
import InfoPanel from '@/components/game/InfoPanel.vue'
</script>

<style scoped lang="scss">
.game-page {
  position: fixed;
  inset: 0;
}
</style>
