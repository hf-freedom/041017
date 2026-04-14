<script setup lang="ts">
import { ref, computed } from 'vue'
import dayjs from 'dayjs'
import { useStore } from '../store'
import type { DayOfWeek } from '../types'

const store = useStore()

const customDateInput = ref('')

const weekDays = [
  { value: 0 as DayOfWeek, label: '周日', short: '日' },
  { value: 1 as DayOfWeek, label: '周一', short: '一' },
  { value: 2 as DayOfWeek, label: '周二', short: '二' },
  { value: 3 as DayOfWeek, label: '周三', short: '三' },
  { value: 4 as DayOfWeek, label: '周四', short: '四' },
  { value: 5 as DayOfWeek, label: '周五', short: '五' },
  { value: 6 as DayOfWeek, label: '周六', short: '六' }
]

const lockedDaysOfWeek = computed(() => store.state.lockedDays.daysOfWeek)
const lockedCustomDates = computed(() => store.state.lockedDays.customDates.sort((a, b) => dayjs(a).diff(dayjs(b))))

const toggleDay = (day: DayOfWeek) => {
  store.toggleLockedDayOfWeek(day)
}

const addCustomDate = () => {
  if (customDateInput.value) {
    store.toggleLockedCustomDate(customDateInput.value)
    customDateInput.value = ''
  }
}

const removeCustomDate = (date: string) => {
  store.toggleLockedCustomDate(date)
}
</script>

<template>
  <div class="card">
    <h2 style="margin-bottom: 20px; color: #1f2937;">🔒 日期锁定设置</h2>
    
    <div style="margin-bottom: 24px;">
      <h4 style="margin-bottom: 12px; color: #374151;">按星期锁定</h4>
      <p style="margin-bottom: 12px; color: #6b7280; font-size: 13px;">
        选择每周不需要学习的日期，例如周末休息
      </p>
      <div class="week-day-selector">
        <button
          v-for="day in weekDays"
          :key="day.value"
          @click="toggleDay(day.value)"
          class="week-day-btn"
          :class="{ active: lockedDaysOfWeek.includes(day.value) }"
        >
          {{ day.label }}
        </button>
      </div>
    </div>

    <div>
      <h4 style="margin-bottom: 12px; color: #374151;">自定义锁定日期</h4>
      <p style="margin-bottom: 12px; color: #6b7280; font-size: 13px;">
        添加特定的不需要学习的日期，如节假日
      </p>
      
      <div style="display: flex; gap: 12px; margin-bottom: 16px;">
        <input
          v-model="customDateInput"
          type="date"
          style="flex: 1;"
        />
        <button @click="addCustomDate" class="btn btn-primary">
          添加
        </button>
      </div>

      <div v-if="lockedCustomDates.length === 0" class="empty-dates">
        暂无自定义锁定日期
      </div>
      
      <div v-else class="custom-dates-list">
        <div
          v-for="date in lockedCustomDates"
          :key="date"
          class="custom-date-item"
        >
          <span>📅 {{ dayjs(date).format('YYYY年MM月DD日 dddd') }}</span>
          <button
            @click="removeCustomDate(date)"
            class="btn-remove"
          >
            ✕
          </button>
        </div>
      </div>
    </div>

    <div style="margin-top: 20px; padding: 12px; background: #fef3c7; border-radius: 8px; border-left: 4px solid #f59e0b;">
      <p style="color: #92400e; font-size: 13px; margin: 0;">
        ⚠️ <strong>提示：</strong>修改锁定日期后，已存在的目标不会自动重排。
        建议在创建新目标之前配置好锁定日期。
      </p>
    </div>
  </div>
</template>

<style scoped>
.week-day-selector {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 8px;
}

.week-day-btn {
  padding: 12px 8px;
  border: 2px solid #e5e7eb;
  border-radius: 8px;
  background: white;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  color: #6b7280;
  transition: all 0.2s;
}

.week-day-btn:hover {
  border-color: #667eea;
  color: #667eea;
}

.week-day-btn.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-color: transparent;
}

.custom-dates-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
}

.custom-date-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  font-size: 14px;
  color: #991b1b;
}

.btn-remove {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: none;
  background: #f87171;
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  transition: background 0.2s;
}

.btn-remove:hover {
  background: #ef4444;
}

.empty-dates {
  text-align: center;
  padding: 20px;
  color: #9ca3af;
  font-size: 13px;
  background: #f9fafb;
  border-radius: 8px;
}
</style>
