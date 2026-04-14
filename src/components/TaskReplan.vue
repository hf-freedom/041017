<script setup lang="ts">
import { ref, computed } from 'vue'
import dayjs from 'dayjs'
import { useStore } from '../store'

const store = useStore()

const selectedGoalId = ref('')
const newHoursPerDay = ref(2)
const showReplanModal = ref(false)
const replanFromDate = ref('')
const replanMode = ref<'all' | 'from'>('all')

const goals = computed(() => store.state.goals)

const selectedGoal = computed(() => {
  return goals.value.find(g => g.id === selectedGoalId.value)
})

const pendingPlans = computed(() => {
  if (!selectedGoalId.value) return []
  return store.getGoalPendingPlans(selectedGoalId.value)
})

const pendingHours = computed(() => {
  return pendingPlans.value.reduce((sum, p) => sum + p.hours, 0)
})

const currentHoursPerDay = computed(() => {
  if (pendingPlans.value.length === 0) return 0
  return Math.round((pendingHours.value / pendingPlans.value.length) * 10) / 10
})

const previewResult = computed(() => {
  if (!selectedGoalId.value || pendingPlans.value.length === 0 || newHoursPerDay.value <= 0) return null
  
  const totalHours = pendingHours.value
  const newDaysCount = Math.ceil(totalHours / newHoursPerDay.value)
  
  return {
    totalHours: Math.round(totalHours * 10) / 10,
    hoursPerDay: Math.round(newHoursPerDay.value * 10) / 10,
    daysCount: newDaysCount,
    currentDays: pendingPlans.value.length,
    daysChange: newDaysCount - pendingPlans.value.length
  }
})

const openReplanModal = (goalId: string) => {
  selectedGoalId.value = goalId
  newHoursPerDay.value = currentHoursPerDay.value || 2
  replanFromDate.value = store.state.currentDate
  replanMode.value = 'all'
  showReplanModal.value = true
}

const executeReplan = () => {
  if (!selectedGoalId.value || !previewResult.value) return
  
  if (replanMode.value === 'all') {
    store.replanTask(selectedGoalId.value, newHoursPerDay.value)
  } else {
    store.replanTaskFromDay(selectedGoalId.value, replanFromDate.value, newHoursPerDay.value)
  }
  
  showReplanModal.value = false
}

const adjustHours = (delta: number) => {
  newHoursPerDay.value = Math.max(0.5, newHoursPerDay.value + delta)
}

const quickSetHours = (hours: number) => {
  newHoursPerDay.value = hours
}

defineExpose({
  openReplanModal
})
</script>

<template>
  <div class="card" v-if="goals.length > 0">
    <h2 style="margin-bottom: 20px; color: #1f2937;">🔄 任务重新规划</h2>
    
    <p style="margin-bottom: 16px; color: #6b7280; font-size: 14px;">
      选择目标任务，设置新的每日学习时长。总小时数不变，天数会自动调整。
    </p>

    <div style="display: flex; flex-direction: column; gap: 12px;">
      <div
        v-for="goal in goals"
        :key="goal.id"
        style="padding: 16px; background: #f9fafb; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;"
      >
        <div>
          <h4 style="margin-bottom: 4px;">{{ goal.name }}</h4>
          <div style="font-size: 13px; color: #6b7280;">
            剩余 {{ store.getGoalPendingPlans(goal.id).length }} 天 ·
            {{ store.getGoalPendingPlans(goal.id).reduce((sum, p) => sum + p.hours, 0).toFixed(1) }} 小时 ·
            每日 {{ (store.getGoalPendingPlans(goal.id).reduce((sum, p) => sum + p.hours, 0) / Math.max(1, store.getGoalPendingPlans(goal.id).length)).toFixed(1) }}h
          </div>
        </div>
        <button
          @click="openReplanModal(goal.id)"
          class="btn btn-primary"
          style="padding: 8px 16px; font-size: 13px;"
        >
          重新规划
        </button>
      </div>
    </div>

    <div v-if="showReplanModal" class="modal-overlay" @click="showReplanModal = false">
      <div class="modal-content" @click.stop>
        <h3 style="margin-bottom: 16px;">🔄 重新规划任务</h3>
        
        <div style="margin-bottom: 16px; padding: 12px; background: #f3f4f6; border-radius: 8px;">
          <strong>{{ selectedGoal?.name }}</strong>
          <div style="font-size: 13px; color: #6b7280; margin-top: 4px;">
            当前剩余: {{ pendingHours.toFixed(1) }} 小时 / {{ pendingPlans.length }} 天
          </div>
          <div style="font-size: 13px; color: #6b7280;">
            当前每日时长: {{ currentHoursPerDay.toFixed(1) }} 小时
          </div>
        </div>

        <div style="margin-bottom: 16px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 500;">规划模式</label>
          <div style="display: flex; gap: 12px;">
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer;">
              <input type="radio" v-model="replanMode" value="all" />
              <span>全部待完成任务</span>
            </label>
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer;">
              <input type="radio" v-model="replanMode" value="from" />
              <span>从指定日期开始</span>
            </label>
          </div>
        </div>

        <div v-if="replanMode === 'from'" style="margin-bottom: 16px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 500;">起始日期</label>
          <input
            v-model="replanFromDate"
            type="date"
            style="width: 100%;"
          />
        </div>

        <div style="margin-bottom: 16px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 500;">快捷设置</label>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button
              v-for="h in [1, 2, 3, 4, 5, 6, 8, 10]"
              :key="h"
              @click="quickSetHours(h)"
              class="btn"
              :class="newHoursPerDay === h ? 'btn-primary' : 'btn-secondary'"
              style="padding: 6px 12px; font-size: 12px;"
            >
              {{ h }}h/天
            </button>
          </div>
        </div>

        <div style="margin-bottom: 20px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 500;">设置每日学习时长</label>
          <div style="display: flex; align-items: center; gap: 12px;">
            <button
              @click="adjustHours(-1)"
              class="btn btn-secondary"
              style="padding: 8px 16px;"
            >
              -1h
            </button>
            <button
              @click="adjustHours(-0.5)"
              class="btn btn-secondary"
              style="padding: 8px 16px;"
            >
              -0.5h
            </button>
            <input
              v-model.number="newHoursPerDay"
              type="number"
              step="0.5"
              min="0.5"
              style="flex: 1; text-align: center; font-size: 18px; font-weight: 600;"
            />
            <button
              @click="adjustHours(0.5)"
              class="btn btn-secondary"
              style="padding: 8px 16px;"
            >
              +0.5h
            </button>
            <button
              @click="adjustHours(1)"
              class="btn btn-secondary"
              style="padding: 8px 16px;"
            >
              +1h
            </button>
          </div>
        </div>

        <div v-if="previewResult" style="margin-bottom: 20px; padding: 16px; background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%); border-radius: 8px;">
          <h4 style="margin-bottom: 12px; color: #166534;">📊 规划预览</h4>
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; text-align: center;">
            <div>
              <div style="font-size: 24px; font-weight: 700; color: #166534;">{{ previewResult.totalHours }}h</div>
              <div style="font-size: 12px; color: #4b5563;">总时长(不变)</div>
            </div>
            <div>
              <div style="font-size: 24px; font-weight: 700; color: #166534;">{{ previewResult.hoursPerDay }}h</div>
              <div style="font-size: 12px; color: #4b5563;">每日时长</div>
            </div>
            <div>
              <div style="font-size: 24px; font-weight: 700; color: #166534;">{{ previewResult.daysCount }}</div>
              <div style="font-size: 12px; color: #4b5563;">新天数</div>
            </div>
            <div>
              <div style="font-size: 24px; font-weight: 700;" :style="{ color: previewResult.daysChange > 0 ? '#dc2626' : previewResult.daysChange < 0 ? '#059669' : '#166534' }">
                {{ previewResult.daysChange > 0 ? '+' : '' }}{{ previewResult.daysChange }}
              </div>
              <div style="font-size: 12px; color: #4b5563;">天数变化</div>
            </div>
          </div>
          <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #86efac; font-size: 13px; color: #166534;">
            💡 从 {{ previewResult.currentDays }} 天 → {{ previewResult.daysCount }} 天
          </div>
        </div>

        <div v-else style="margin-bottom: 20px; padding: 12px; background: #fef2f2; border-radius: 8px; color: #dc2626; text-align: center;">
          ⚠️ 请设置有效的每日时长（大于0）
        </div>

        <div style="display: flex; gap: 12px; justify-content: flex-end;">
          <button @click="showReplanModal = false" class="btn btn-secondary">取消</button>
          <button
            @click="executeReplan"
            class="btn btn-primary"
            :disabled="!previewResult"
          >
            确认重新规划
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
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
  width: 550px;
  max-width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}
</style>
