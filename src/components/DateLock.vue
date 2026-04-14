<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../store'

const store = useStore()

const dateLocks = computed(() => store.state.dateLocks)

const toggleLock = (dayOfWeek: number) => {
  store.toggleDateLock(dayOfWeek)
}

const lockedCount = computed(() => {
  return dateLocks.value.filter(l => l.enabled).length
})
</script>

<template>
  <div class="card">
    <h2 style="margin-bottom: 20px; color: #1f2937;">
      🔒 日期锁定设置
      <span v-if="lockedCount > 0" style="font-size: 14px; color: #6b7280; margin-left: 8px;">
        (已锁定 {{ lockedCount }} 天)
      </span>
    </h2>
    
    <p style="margin-bottom: 16px; color: #6b7280; font-size: 14px;">
      选择每周不需要学习的日期，锁定后这些日期将显示为不可用状态
    </p>

    <div class="lock-grid">
      <div
        v-for="lock in dateLocks"
        :key="lock.id"
        class="lock-item"
        :class="{ 'locked': lock.enabled }"
        @click="toggleLock(lock.dayOfWeek)"
      >
        <div class="lock-day">{{ lock.label }}</div>
        <div class="lock-status">
          <span v-if="lock.enabled" class="lock-badge locked-badge">🔒 已锁定</span>
          <span v-else class="lock-badge unlocked-badge">🔓 可用</span>
        </div>
      </div>
    </div>

    <div v-if="lockedCount > 0" style="margin-top: 16px; padding: 12px; background: #fef3c7; border-radius: 8px; font-size: 13px; color: #92400e;">
      💡 提示：锁定的日期将不会安排学习任务，已有任务会自动顺延到下一个可用日期
    </div>
  </div>
</template>

<style scoped>
.lock-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 12px;
}

.lock-item {
  background: #f9fafb;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  padding: 16px 8px;
  text-align: center;
  cursor: pointer;
  transition: all 0.3s ease;
}

.lock-item:hover {
  border-color: #667eea;
  transform: translateY(-2px);
}

.lock-item.locked {
  background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
  border-color: #f59e0b;
}

.lock-day {
  font-size: 16px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 8px;
}

.lock-status {
  font-size: 12px;
}

.lock-badge {
  display: inline-block;
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 11px;
}

.locked-badge {
  background: #f59e0b;
  color: white;
}

.unlocked-badge {
  background: #e5e7eb;
  color: #6b7280;
}

@media (max-width: 768px) {
  .lock-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (max-width: 480px) {
  .lock-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
