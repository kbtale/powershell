<script setup>
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/vue/dialog'
import { useToolkit } from '../composables/useToolkit.js'

const { items, count, removeItem, clearAll, exportToolkit } = useToolkit()

const riskLabel = (level) => {
  if (level === 'high') return 'Destructive'
  if (level === 'caution') return 'Caution'
  return 'Safe'
}
</script>

<template>
  <div class="toolkit-nav-wrap">
    <Dialog>
      <DialogTrigger class="toolkit-trigger" aria-label="Open My Toolkit bookmarks">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
        </svg>
        <span class="toolkit-trigger-text">Toolkit</span>
        <span v-if="count > 0" class="toolkit-badge">{{ count }}</span>
      </DialogTrigger>

      <DialogBackdrop class="toolkit-backdrop" />

      <DialogContent class="toolkit-drawer">
        <div class="toolkit-header">
          <div>
            <DialogTitle class="toolkit-title">My Toolkit</DialogTitle>
            <DialogDescription class="toolkit-desc">
              Saved PowerShell scripts stored locally in this browser.
            </DialogDescription>
          </div>
          <DialogClose class="toolkit-close" aria-label="Close My Toolkit">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
            </svg>
          </DialogClose>
        </div>

        <div class="toolkit-body">
          <div v-if="items.length === 0" class="toolkit-empty">
            <p class="toolkit-empty-title">No saved scripts yet</p>
            <p class="toolkit-empty-sub">Click Save on any script page to build your personal sysadmin toolkit.</p>
          </div>

          <ul v-else class="toolkit-list">
            <li v-for="item in items" :key="item.id" class="toolkit-item">
              <a :href="`/scripts/${item.id}`" class="toolkit-item-link">
                <span class="toolkit-item-name">{{ item.title }}</span>
                <span class="toolkit-item-meta">
                  <span v-if="item.category" class="toolkit-meta-cat">{{ item.category }}</span>
                  <span class="toolkit-meta-risk" :data-risk="item.riskLevel">{{ riskLabel(item.riskLevel) }}</span>
                  <span v-if="item.requiresAdmin" class="toolkit-meta-admin">Admin</span>
                </span>
              </a>
              <button
                type="button"
                class="toolkit-remove-btn"
                :aria-label="`Remove ${item.title} from toolkit`"
                @click="removeItem(item.id)"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
                </svg>
              </button>
            </li>
          </ul>
        </div>

        <div v-if="items.length > 0" class="toolkit-footer">
          <button type="button" class="toolkit-action-btn" @click="exportToolkit">Export JSON</button>
          <button type="button" class="toolkit-action-btn danger" @click="clearAll">Clear All</button>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>

<style scoped>
.toolkit-nav-wrap {
  display: inline-flex;
  align-items: center;
  margin-left: 12px;
}

.toolkit-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s, background-color 0.2s;
}

.toolkit-trigger:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.toolkit-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--vp-c-brand-1);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.toolkit-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
}

.toolkit-drawer {
  position: fixed;
  top: 12px;
  right: 12px;
  bottom: 12px;
  z-index: 91;
  width: min(400px, calc(100vw - 24px));
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
  overflow: hidden;
}

.toolkit-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--vp-c-divider);
}

.toolkit-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.toolkit-desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
}

.toolkit-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  cursor: pointer;
}

.toolkit-close:hover {
  color: var(--vp-c-text-1);
  border-color: var(--vp-c-text-2);
}

.toolkit-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px;
}

.toolkit-empty {
  padding: 40px 16px;
  text-align: center;
}

.toolkit-empty-title {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.toolkit-empty-sub {
  margin: 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
  line-height: 1.5;
}

.toolkit-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.toolkit-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  transition: border-color 0.2s;
}

.toolkit-item:hover {
  border-color: var(--vp-c-brand-1);
}

.toolkit-item-link {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-decoration: none;
  color: inherit;
}

.toolkit-item-name {
  font-size: 13px;
  font-weight: 600;
  font-family: var(--vp-font-family-mono);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toolkit-item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
}

.toolkit-meta-cat {
  color: var(--vp-c-text-2);
}

.toolkit-meta-risk[data-risk='safe'] {
  color: #10b981;
  font-weight: 600;
}

.toolkit-meta-risk[data-risk='caution'] {
  color: #f59e0b;
  font-weight: 600;
}

.toolkit-meta-risk[data-risk='high'] {
  color: #ef4444;
  font-weight: 600;
}

.toolkit-meta-admin {
  color: #f59e0b;
  font-weight: 600;
}

.toolkit-remove-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--vp-c-text-3);
  cursor: pointer;
}

.toolkit-remove-btn:hover {
  color: #ef4444;
  background: rgba(239, 68, 68, 0.1);
}

.toolkit-footer {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-top: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.toolkit-action-btn {
  flex: 1;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s;
}

.toolkit-action-btn:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.toolkit-action-btn.danger:hover {
  border-color: #ef4444;
  color: #ef4444;
}

@media (max-width: 640px) {
  .toolkit-trigger-text {
    display: none;
  }
}
</style>
