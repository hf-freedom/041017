<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import dayjs from 'dayjs'
import { useStore } from '../store'

const store = useStore()
const showModal = ref(false)
const selectedGoalId = ref('')
const selectedFromDate = ref('')
const hoursAdjustment = ref(0)

const goals = computed(() => store.state.goals)

const selectedGoal = computed(() => {
  return goals.value.find(g => g.id === selectedGoalId.value)
})

const pendingPlans = computed(() => {
  if (!selectedGoalId.value || !selectedFromDate.value) return []
  return store.state.dayPlans.filter(d =>
    d.goalId === selectedGoalId.value &&
    d.date >= selectedFromDate.value &&
    d.status === 'pending'
  ).sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))
})

const currentTotalHours = computed(() => {
  return pendingPlans.value.reduce((sum, p) => sum + p.hours, 0)
})

const currentDaysCount = computed(() => pendingPlans.value.length)

const currentHoursPerDay = computed(() => {
  if (currentDaysCount.value === 0) return 0
  return currentTotalHours.value / currentDaysCount.value
})

const lockedDates = computed(() => {
  if (!selectedGoalId.value) return []
  return store.getGoalLockedDates(selectedGoalId.value)
})

const availableDaysCount = computed(() => {
  if (!selectedFromDate.value || currentDaysCount.value === 0) return 0

  // 计算从起始日期开始的可用日期数量
  let count = 0
  let currentDate = dayjs(selectedFromDate.value)
  const neededDays = Math.ceil(currentTotalHours.value / newHoursPerDay.value)

  while (count < neededDays) {
    const dayOfWeek = currentDate.day()
    const isLocked = lockedDates.value.some(ld => ld.dayOfWeek === dayOfWeek)
    if (!isLocked) {
      count++
    }
    currentDate = currentDate.add(1, 'day')
  }

  return count
})

const newHoursPerDay = computed(() => {
  if (currentDaysCount.value === 0) return 0
  const newTotal = Math.max(0.5, currentTotalHours.value + hoursAdjustment.value)
  // 根据锁定的日期重新计算实际可用的天数
  const neededDays = Math.ceil(newTotal / Math.max(0.5, currentTotalHours.value / currentDaysCount.value))
  return newTotal / neededDays
})

const estimatedEndDate = computed(() => {
  if (!selectedFromDate.value || availableDaysCount.value === 0) return ''

  let currentDate = dayjs(selectedFromDate.value)
  let daysCounted = 0

  while (daysCounted < availableDaysCount.value) {
    const dayOfWeek = currentDate.day()
    const isLocked = lockedDates.value.some(ld => ld.dayOfWeek === dayOfWeek)
    if (!isLocked) {
      daysCounted++
    }
    currentDate = currentDate.add(1, 'day')
  }

  return currentDate.subtract(1, 'day').format('YYYY-MM-DD')
})

watch(selectedGoalId, (newGoalId) => {
  if (newGoalId) {
    const goal = goals.value.find(g => g.id === newGoalId)
    if (goal) {
      selectedFromDate.value = dayjs().format('YYYY-MM-DD')
    }
  }
  hoursAdjustment.value = 0
})

const openModal = () => {
  if (goals.value.length > 0) {
    selectedGoalId.value = goals.value[0].id
  }
  hoursAdjustment.value = 0
  showModal.value = true
}

const adjustHours = (delta: number) => {
  hoursAdjustment.value += delta
}

const resetAdjustment = () => {
  hoursAdjustment.value = 0
}

const confirmReschedule = () => {
  if (!selectedGoalId.value || !selectedFromDate.value) return

  store.adjustGoalHours(selectedGoalId.value, selectedFromDate.value, hoursAdjustment.value)
  showModal.value = false
  hoursAdjustment.value = 0
}

const formatDate = (date: string) => {
  return dayjs(date).format('MM月DD日')
}
</script>

<template>
  <div class="task-reschedule">
    <button @click="openModal" class="btn btn-secondary" style="padding: 6px 12px; font-size: 13px;">
      🔄 任务重新规划
    </button>

    <div v-if="showModal" class="modal-overlay" @click="showModal = false">
      <div class="modal-content" @click.stop>
        <h3 style="margin-bottom: 16px;">🔄 任务重新规划</h3>
        <p style="margin-bottom: 16px; color: #6b7280; font-size: 14px;">
          调整每天学习时长，系统会自动重新排期，总任务数不变
        </p>

        <div style="margin-bottom: 16px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 500;">选择目标</label>
          <select v-model="selectedGoalId" style="width: 100%;">
            <option v-for="goal in goals" :key="goal.id" :value="goal.id">
              {{ goal.name }}
            </option>
          </select>
        </div>

        <div style="margin-bottom: 16px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 500;">重新规划起始日期</label>
          <input v-model="selectedFromDate" type="date" style="width: 100%;" />
          <div style="font-size: 12px; color: #6b7280; margin-top: 4px;">
            从该日期开始的未完成任务将被重新规划
          </div>
        </div>

        <div v-if="pendingPlans.length > 0" style="margin-bottom: 20px;">
          <div style="background: #f3f4f6; padding: 12px; border-radius: 8px; margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #6b7280;">剩余任务数：</span>
              <span style="font-weight: 600;">{{ currentDaysCount }} 天</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #6b7280;">剩余总时长：</span>
              <span style="font-weight: 600;">{{ currentTotalHours.toFixed(1) }} 小时</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #6b7280;">当前每天时长：</span>
              <span style="font-weight: 600;">{{ currentHoursPerDay.toFixed(1) }} 小时/天</span>
            </div>
          </div>

          <label style="display: block; margin-bottom: 12px; font-weight: 500;">调整每天学习时长</label>
          <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
            <button @click="adjustHours(-0.5)" class="btn btn-secondary" style="padding: 8px 12px;">-0.5h</button>
            <button @click="adjustHours(-0.1)" class="btn btn-secondary" style="padding: 8px 12px;">-0.1h</button>
            <div style="flex: 1; text-align: center; font-size: 18px; font-weight: 600; color: #667eea;">
              {{ newHoursPerDay.toFixed(1) }}h/天
            </div>
            <button @click="adjustHours(0.1)" class="btn btn-secondary" style="padding: 8px 12px;">+0.1h</button>
            <button @click="adjustHours(0.5)" class="btn btn-secondary" style="padding: 8px 12px;">+0.5h</button>
          </div>

          <div v-if="hoursAdjustment !== 0" style="display: flex; justify-content: center;">
            <button @click="resetAdjustment" class="btn btn-secondary" style="padding: 4px 12px; font-size: 12px;">
              重置调整
            </button>
          </div>

          <div v-if="lockedDates.length > 0" style="margin-top: 12px; padding: 10px; background: #fef3c7; border-radius: 8px; font-size: 12px; color: #92400e;">
            <strong>已锁定日期：</strong>{{ lockedDates.map(ld => ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][ld.dayOfWeek]).join('、') }}
          </div>

          <div v-if="hoursAdjustment !== 0" style="margin-top: 16px; padding: 12px; border-radius: 8px;"
               :style="{ background: hoursAdjustment > 0 ? '#dcfce7' : '#fef3c7' }">
            <div style="font-size: 13px; color: #374151;">
              <div style="margin-bottom: 8px;">
                <strong>重新规划后：</strong>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>每天学习时长：</span>
                <span style="font-weight: 600;">{{ newHoursPerDay.toFixed(1) }} 小时/天</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>实际需要天数：</span>
                <span style="font-weight: 600;">{{ availableDaysCount }} 天</span>
              </div>
              <div style="display: flex; justify-content: space-between;">
                <span>预计完成日期：</span>
                <span style="font-weight: 600;">{{ formatDate(estimatedEndDate) }}</span>
              </div>
            </div>
          </div>
        </div>

        <div v-else style="background: #fef3c7; padding: 16px; border-radius: 8px; margin-bottom: 20px; text-align: center; color: #92400e;">
          该日期后没有待完成的任务
        </div>

        <div style="display: flex; gap: 12px; justify-content: flex-end;">
          <button @click="showModal = false" class="btn btn-secondary">取消</button>
          <button
            @click="confirmReschedule"
            class="btn btn-primary"
            :disabled="pendingPlans.length === 0 || hoursAdjustment === 0"
          >
            确认重新规划
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.task-reschedule {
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
  width: 480px;
  max-width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
