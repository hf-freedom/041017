<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useStore } from '../store'
import type { LockedDate } from '../types'

const store = useStore()
const showModal = ref(false)
const selectedGoalId = ref('')

const goals = computed(() => store.state.goals)

const weekDays = [
  { label: '周日', value: 0 },
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 }
]

const selectedLockedDays = ref<number[]>([])

watch(selectedGoalId, (newGoalId) => {
  if (newGoalId) {
    const lockedDates = store.getGoalLockedDates(newGoalId)
    selectedLockedDays.value = lockedDates.map(ld => ld.dayOfWeek)
  } else {
    selectedLockedDays.value = []
  }
})

const openModal = () => {
  if (goals.value.length > 0) {
    selectedGoalId.value = goals.value[0].id
  }
  showModal.value = true
}

const toggleDay = (dayValue: number) => {
  const index = selectedLockedDays.value.indexOf(dayValue)
  if (index >= 0) {
    selectedLockedDays.value.splice(index, 1)
  } else {
    selectedLockedDays.value.push(dayValue)
  }
}

const saveLockedDates = () => {
  if (!selectedGoalId.value) return

  const lockedDates: LockedDate[] = selectedLockedDays.value.map(dayOfWeek => ({ dayOfWeek }))
  store.setGoalLockedDates(selectedGoalId.value, lockedDates)
  showModal.value = false
}

const getGoalName = (goalId: string) => {
  const goal = goals.value.find(g => g.id === goalId)
  return goal ? goal.name : ''
}
</script>

<template>
  <div class="date-lock-setting">
    <button @click="openModal" class="btn btn-secondary" style="padding: 6px 12px; font-size: 13px;">
      🔒 日期锁定设置
    </button>

    <div v-if="showModal" class="modal-overlay" @click="showModal = false">
      <div class="modal-content" @click.stop>
        <h3 style="margin-bottom: 20px;">🔒 日期锁定设置</h3>
        <p style="margin-bottom: 16px; color: #6b7280; font-size: 14px;">
          选择需要锁定的星期几，锁定后该日期将不会安排学习任务，计划会自动顺延
        </p>

        <div style="margin-bottom: 20px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 500;">选择目标</label>
          <select v-model="selectedGoalId" style="width: 100%;">
            <option v-for="goal in goals" :key="goal.id" :value="goal.id">
              {{ goal.name }}
            </option>
          </select>
        </div>

        <div style="margin-bottom: 20px;">
          <label style="display: block; margin-bottom: 12px; font-weight: 500;">锁定日期（每周）</label>
          <div style="display: flex; flex-wrap: wrap; gap: 8px;">
            <button
              v-for="day in weekDays"
              :key="day.value"
              @click="toggleDay(day.value)"
              :class="['day-btn', { active: selectedLockedDays.includes(day.value) }]"
            >
              {{ day.label }}
            </button>
          </div>
        </div>

        <div style="background: #fef3c7; padding: 12px; border-radius: 8px; margin-bottom: 20px; font-size: 13px; color: #92400e;">
          <strong>提示：</strong>保存后系统会自动重新排期，跳过上锁定的日期
        </div>

        <div style="display: flex; gap: 12px; justify-content: flex-end;">
          <button @click="showModal = false" class="btn btn-secondary">取消</button>
          <button @click="saveLockedDates" class="btn btn-primary">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.date-lock-setting {
  position: relative;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 12px;
  padding: 24px;
  width: 450px;
  max-width: 90%;
}

.day-btn {
  padding: 10px 16px;
  border: 2px solid #e5e7eb;
  border-radius: 8px;
  background: white;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s ease;
}

.day-btn:hover {
  border-color: #667eea;
}

.day-btn.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-color: #667eea;
}
</style>
