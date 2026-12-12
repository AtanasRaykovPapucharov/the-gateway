<template>
  <q-dialog v-model="open" transition-show="scale" transition-hide="fade">
    <div class="panel glass">
      <div class="head">
        <div>
          <h2 class="serif">{{ t('codex.title') }}</h2>
          <div class="sub">{{ t('codex.found', { n: store.loreCount, total: store.loreTotal }) }}</div>
        </div>
        <button class="icon-btn" :aria-label="t('dialog.close')" @click="open = false"><q-icon name="close" /></button>
      </div>
      <div class="list">
        <section v-for="(w, i) in worlds" :key="i" class="world" :style="{ '--c': colors[i] }">
          <template v-if="i <= store.progress.unlocked">
            <h3 class="serif">{{ w.name }} <small>· {{ w.subtitle }}</small></h3>
            <div v-for="(l, k) in w.lore" :key="k" class="entry" :class="{ found: has(i, k) }">
              <q-icon :name="has(i, k) ? 'auto_awesome' : 'lock'" class="ic" />
              <div v-if="has(i, k)">
                <div class="lt serif">{{ l.title }}</div>
                <div class="lx">{{ l.text }}</div>
              </div>
              <div v-else class="lx dim">{{ t('codex.unknown') }}</div>
            </div>
          </template>
          <div v-else class="entry locked"><q-icon name="lock" class="ic" /><div class="lx dim">{{ t('codex.worldLocked') }}</div></div>
        </section>
      </div>
    </div>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGameStore } from '@/stores/game'
import { WORLD_COLORS } from '@/game/worlds/colors'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const open = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })
const { t, tm, rt } = useI18n()
const store = useGameStore()
const colors = WORLD_COLORS
const worlds = computed(() => tm('worlds').map(w => ({
  name: rt(w.name), subtitle: rt(w.subtitle), lore: w.lore.map(l => ({ title: rt(l.title), text: rt(l.text) }))
})))
const has = (w, k) => (store.progress.lore[w] || []).includes(k)
</script>

<style scoped lang="scss">
.panel { width: min(640px, 94vw); max-height: 88vh; display: flex; flex-direction: column; padding: 22px 0 10px; }
.head { display: flex; justify-content: space-between; align-items: flex-start; padding: 0 24px 12px;
  h2 { margin: 0; font-size: 34px; line-height: 1; font-weight: 700; } .sub { color: var(--ink-dim); font-size: 13px; margin-top: 6px; } }
.list { overflow: auto; padding: 0 24px 12px; }
.world { border-left: 3px solid var(--c); padding: 6px 0 6px 14px; margin: 14px 0;
  h3 { margin: 0 0 6px; font-size: 22px; font-weight: 700; color: var(--c); line-height: 1.2; small { color: var(--ink-dim); font-weight: 500; font-size: 15px; } } }
.entry { display: flex; gap: 12px; padding: 8px 0; align-items: flex-start;
  .ic { margin-top: 3px; color: var(--c, var(--gold)); font-size: 18px; flex: none; }
  .lt { font-size: 19px; font-weight: 700; line-height: 1.2; }
  .lx { font-size: 14px; line-height: 1.55; color: var(--ink); opacity: .9; }
  .dim { color: var(--ink-dim); font-style: italic; opacity: .7; } }
</style>
