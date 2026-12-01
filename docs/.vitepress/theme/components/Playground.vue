<script setup>
import { ref, computed, watch } from 'vue'
import { Switch, SwitchThumb } from '@ui-sdk/vue/switch'
import { renderParameterizedScript, buildOneLiner, isNumericType, isSwitchType } from '../../../../scripts/script-renderer.js'
import { useToolkit } from '../composables/useToolkit.js'

const props = defineProps([
  'id',
  'title',
  'category',
  'description',
  'code',
  'params',
  'requirements',
  'safety',
  'relativePath',
])

const { isSaved, toggleItem } = useToolkit()
const variables = ref({})

const parsedParams = computed(() => {
  try {
    return JSON.parse(props.params || '[]')
  } catch {
    return []
  }
})

const parsedRequirements = computed(() => {
  try {
    return JSON.parse(props.requirements || '[]')
  } catch {
    return []
  }
})

const parsedSafety = computed(() => {
  try {
    const data = JSON.parse(props.safety || '{}')
    return {
      requiresAdmin: Boolean(data.requiresAdmin),
      modules: Array.isArray(data.modules) ? data.modules : [],
      psVersion: data.psVersion || null,
      destructiveCmdlets: Array.isArray(data.destructiveCmdlets) ? data.destructiveCmdlets : [],
      riskLevel: data.riskLevel || 'safe',
    }
  } catch {
    return {
      requiresAdmin: false,
      modules: [],
      psVersion: null,
      destructiveCmdlets: [],
      riskLevel: 'safe',
    }
  }
})

watch(
  () => [props.id, props.params],
  () => {
    const initial = {}
    for (const param of parsedParams.value) {
      if (isSwitchType(param.type)) {
        initial[param.name] = String(param.defaultValue).toLowerCase() === 'true'
      } else {
        initial[param.name] = param.defaultValue || ''
      }
    }
    variables.value = initial
  },
  { immediate: true }
)

const generatedCode = computed(() =>
  renderParameterizedScript(props.code || '', parsedParams.value, variables.value)
)

const oneLinerCommand = computed(() =>
  buildOneLiner(props.title || props.id, parsedParams.value, variables.value, generatedCode.value)
)

const saved = computed(() => isSaved(props.id || props.title))

const riskText = computed(() => {
  if (parsedSafety.value.riskLevel === 'high') return 'Destructive Cmdlets'
  if (parsedSafety.value.riskLevel === 'caution') return 'Elevated / Module'
  return 'Safe to Inspect'
})

const copiedMode = ref('')
const copyText = async (text, mode) => {
  try {
    await navigator.clipboard.writeText(text)
    copiedMode.value = mode
    setTimeout(() => {
      if (copiedMode.value === mode) copiedMode.value = ''
    }, 2000)
  } catch {
  }
}

const downloadScript = () => {
  const filename = `${(props.title || props.id || 'script').replace(/\.ps1$/i, '')}.ps1`
  const blob = new Blob([generatedCode.value + '\n'], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

const handleSaveToggle = () => {
  toggleItem({
    id: props.id || props.title,
    title: props.title || props.id,
    category: props.category || '',
    riskLevel: parsedSafety.value.riskLevel,
    requiresAdmin: parsedSafety.value.requiresAdmin,
  })
}
</script>

<template>
  <div class="playground">
    <div class="playground-header">
      <div class="playground-heading">
        <div class="playground-meta-row">
          <span v-if="category" class="category-chip">{{ category }}</span>
          <span class="safety-badge" :data-risk="parsedSafety.riskLevel">
            <span class="safety-dot" aria-hidden="true" />
            {{ riskText }}
          </span>
          <span v-if="parsedSafety.requiresAdmin" class="safety-badge" data-risk="admin">
            Requires Admin
          </span>
          <span v-if="parsedSafety.psVersion" class="safety-badge" data-risk="info">
            PS {{ parsedSafety.psVersion }}+
          </span>
        </div>
        <h1 class="playground-title">{{ title }}</h1>
      </div>

      <button
        type="button"
        class="save-btn"
        :class="{ active: saved }"
        :aria-pressed="saved"
        @click="handleSaveToggle"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" :fill="saved ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
        </svg>
        <span>{{ saved ? 'Saved' : 'Save' }}</span>
      </button>
    </div>

    <p v-if="description" class="playground-desc">{{ description }}</p>

    <div v-if="parsedSafety.destructiveCmdlets.length > 0" class="danger-banner" role="alert">
      <div class="danger-title">Review before running</div>
      <p class="danger-copy">
        This script invokes potentially destructive cmdlets:
        <code v-for="cmdlet in parsedSafety.destructiveCmdlets" :key="cmdlet" class="danger-cmdlet">{{ cmdlet }}</code>
      </p>
    </div>

    <section v-if="parsedRequirements.length > 0 || parsedSafety.modules.length > 0" class="req-section">
      <div class="section-bar">
        <span class="section-label">Prerequisites & Modules</span>
      </div>
      <div class="req-list">
        <span v-for="mod in parsedSafety.modules" :key="`mod-${mod}`" class="req-pill module-pill">
          Module: {{ mod }}
        </span>
        <span v-for="req in parsedRequirements" :key="`req-${req}`" class="req-pill">
          #Requires {{ req }}
        </span>
      </div>
    </section>

    <section class="code-section">
      <div class="section-bar">
        <span class="section-label">Script</span>
        <div class="action-group">
          <button
            type="button"
            class="copy-btn"
            :class="{ copied: copiedMode === 'script' }"
            @click="copyText(generatedCode, 'script')"
          >
            <svg v-if="copiedMode !== 'script'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
            <span>{{ copiedMode === 'script' ? 'Copied' : 'Copy Script' }}</span>
          </button>

          <button
            type="button"
            class="copy-btn"
            :class="{ copied: copiedMode === 'oneliner' }"
            @click="copyText(oneLinerCommand, 'oneliner')"
          >
            <svg v-if="copiedMode !== 'oneliner'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
            <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
            <span>{{ copiedMode === 'oneliner' ? 'Copied' : 'One-Liner' }}</span>
          </button>

          <button
            type="button"
            class="copy-btn"
            @click="downloadScript"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>.ps1</span>
          </button>
        </div>
      </div>
      <pre class="code-pre"><code>{{ generatedCode }}</code></pre>
      <div class="oneliner-bar">
        <span class="oneliner-label">One-Liner</span>
        <code class="oneliner-code">{{ oneLinerCommand }}</code>
      </div>
    </section>

    <section v-if="parsedParams.length > 0" class="customize-section">
      <div class="section-bar">
        <span class="section-label">Customize Parameters</span>
      </div>
      <div class="param-grid">
        <div v-for="param in parsedParams" :key="param.name" class="param-item">
          <label :for="`param-${param.name}`" class="param-label">
            {{ param.name }}
            <code class="param-type">{{ param.type }}</code>
          </label>

          <div v-if="isSwitchType(param.type)" class="switch-row">
            <Switch
              :id="`param-${param.name}`"
              :checked="Boolean(variables[param.name])"
              class="sdk-switch"
              @update:checked="(val) => { variables[param.name] = val }"
            >
              <SwitchThumb class="sdk-switch-thumb" />
            </Switch>
            <span class="switch-state">{{ variables[param.name] ? 'On' : 'Off' }}</span>
          </div>

          <input
            v-else-if="isNumericType(param.type)"
            :id="`param-${param.name}`"
            v-model.number="variables[param.name]"
            type="number"
            class="param-input"
          />

          <input
            v-else
            :id="`param-${param.name}`"
            v-model="variables[param.name]"
            type="text"
            class="param-input"
            :placeholder="param.defaultValue || 'Enter value...'"
          />

          <p v-if="param.description" class="param-help">{{ param.description }}</p>
        </div>
      </div>
    </section>

    <section v-else class="customize-section">
      <div class="section-bar">
        <span class="section-label">Parameters</span>
      </div>
      <p class="empty-msg">This script has no configurable parameters.</p>
    </section>
  </div>
</template>

<style scoped>
.playground {
  animation: enter 0.25s ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .playground {
    animation: none;
  }
}

@keyframes enter {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.playground-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 0.75rem;
}

.playground-heading {
  min-width: 0;
}

.playground-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.category-chip {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-2);
}

.safety-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid transparent;
}

.safety-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.safety-badge[data-risk='safe'] {
  color: #059669;
  background: rgba(16, 185, 129, 0.12);
  border-color: rgba(16, 185, 129, 0.28);
}

.dark .safety-badge[data-risk='safe'] {
  color: #34d399;
}

.safety-badge[data-risk='caution'],
.safety-badge[data-risk='admin'] {
  color: #b45309;
  background: rgba(245, 158, 11, 0.14);
  border-color: rgba(245, 158, 11, 0.32);
}

.dark .safety-badge[data-risk='caution'],
.dark .safety-badge[data-risk='admin'] {
  color: #fbbf24;
}

.safety-badge[data-risk='high'] {
  color: #dc2626;
  background: rgba(239, 68, 68, 0.12);
  border-color: rgba(239, 68, 68, 0.32);
}

.dark .safety-badge[data-risk='high'] {
  color: #f87171;
}

.safety-badge[data-risk='info'] {
  color: var(--vp-c-brand-1);
  background: color-mix(in srgb, var(--vp-c-brand-1) 10%, transparent);
  border-color: color-mix(in srgb, var(--vp-c-brand-1) 25%, transparent);
}

.playground-title {
  font-size: clamp(1.5rem, 2.5vw, 2rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.2;
  margin: 0;
  word-break: break-word;
}

.save-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  transition: border-color 0.2s, color 0.2s, background-color 0.2s;
}

.save-btn:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.save-btn.active {
  border-color: var(--vp-c-brand-1);
  background: color-mix(in srgb, var(--vp-c-brand-1) 14%, transparent);
  color: var(--vp-c-brand-1);
}

.playground-desc {
  color: var(--vp-c-text-2);
  font-size: 0.9375rem;
  line-height: 1.6;
  margin: 0 0 1.5rem;
}

.danger-banner {
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid rgba(239, 68, 68, 0.35);
  background: rgba(239, 68, 68, 0.08);
  margin-bottom: 1.25rem;
}

.danger-title {
  font-size: 13px;
  font-weight: 700;
  color: #dc2626;
  margin-bottom: 4px;
}

.dark .danger-title {
  color: #f87171;
}

.danger-copy {
  margin: 0;
  font-size: 13px;
  color: var(--vp-c-text-1);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.danger-cmdlet {
  font-size: 12px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(239, 68, 68, 0.16);
  color: #b91c1c;
}

.dark .danger-cmdlet {
  color: #fca5a5;
}

.code-section,
.customize-section,
.req-section {
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 1.25rem;
}

.req-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 16px;
}

.req-pill {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-family: var(--vp-font-family-mono);
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  border: 1px solid var(--vp-c-divider);
}

.module-pill {
  background: color-mix(in srgb, var(--vp-c-brand-1) 10%, var(--vp-c-bg-soft));
  color: var(--vp-c-brand-1);
  border-color: color-mix(in srgb, var(--vp-c-brand-1) 24%, transparent);
}

.section-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.section-label {
  font-size: 0.78rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-2);
}

.action-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}

.copy-btn:hover {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.copy-btn.copied {
  color: #10b981;
  border-color: #10b981;
}

.code-pre {
  margin: 0;
  padding: 1.25rem 1rem;
  background: var(--vp-code-block-bg);
  font-size: 0.8125rem;
  line-height: 1.7;
  overflow-x: auto;
  color: var(--vp-c-text-1);
  min-height: 96px;
}

.oneliner-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-top: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  overflow-x: auto;
}

.oneliner-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-3);
  flex-shrink: 0;
}

.oneliner-code {
  font-size: 12px;
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-text-1);
  white-space: nowrap;
}

.param-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1.25rem;
  padding: 1.25rem 1rem;
}

.param-item {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.param-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.param-type {
  font-size: 0.6875rem;
  font-weight: 400;
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-brand-1);
}

.param-input {
  width: 100%;
  padding: 0.5rem 0.75rem;
  font-size: 0.8125rem;
  font-family: var(--vp-font-family-mono);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  transition: border-color 0.15s, box-shadow 0.15s;
}

.param-input:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--vp-c-brand-1) 14%, transparent);
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.sdk-switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 38px;
  height: 22px;
  padding: 2px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s;
}

.sdk-switch[data-checked] {
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}

.sdk-switch-thumb {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  transition: transform 0.2s;
}

.sdk-switch[data-checked] .sdk-switch-thumb {
  transform: translateX(16px);
}

.switch-state {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--vp-c-text-2);
}

.param-help {
  font-size: 0.75rem;
  color: var(--vp-c-text-3);
  line-height: 1.4;
  margin: 0;
}

.empty-msg {
  padding: 1.25rem 1rem;
  font-size: 0.8125rem;
  color: var(--vp-c-text-3);
  margin: 0;
}

@media (max-width: 640px) {
  .playground-header {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
