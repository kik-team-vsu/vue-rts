<!-- Главная страница -->
<template>
  <div class="index-page">
    <RouterLink class="start-button" :to="{ name: $routes.GAME }">
      Начать игру!
    </RouterLink>
    <RouterLink class="start-button" :to="{ name: $routes.EDITOR }">
      Редактор карт
    </RouterLink>
  </div>
</template>

<script setup lang="ts">

</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.index-page {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: 24px;
}

.start-button {
  font-size: 36px;
  color: $accent;
  text-decoration: none;
  transition: 0.4s;
  padding: 3px;

  @media (hover: hover) {
    &:hover {
      background-color: $accent-hover;
    }
  }
}
</style>