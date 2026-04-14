<script setup lang="ts">
import { ref, computed } from 'vue'
import dayjs from 'dayjs'
import { useStore } from '../store'

const store = useStore()

const showModal = ref(false)
const selectedGoalId = ref('')
const startDate = ref(dayjs().format('YYYY-MM-DD'))
const dailyHours = ref(2)

const goals = computed(() => store.state.goals)

const getGoalStats = (goalId: string) => {
  const pendingPlans = store.state.dayPlans.filter(d => 
    d.goalId === goalId && d.status === 'pending'
  ).sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))
  
  const totalRemainingHours = pendingPlans.reduce((sum, p) => sum + p.hours, 0)
  const currentDays = pendingPlans.length
  const currentAvg = currentDays > 0 ? totalRemainingHours / currentDays : 0
  
  return {
    totalRemainingHours: Math.round(totalRemainingHours * 10) / 10,
    currentDays,
    currentAvg: Math.round(currentAvg * 10) / 10,
    startDate: pendingPlans[0]?.date || dayjs().format('YYYY-MM-DD')
  }
}

const openReplanModal = (goalId: string) => {
  const stats = getGoalStats(goalId)
  selectedGoalId.value = goalId
  startDate.value = stats.startDate
  dailyHours.value = Math.max(0.5, Math.round(stats.currentAvg * 2) / 2)
  showModal.value = true
}

const getNewDays = () => {
  const stats = getGoalStats(selectedGoalId.value)
  return Math.ceil(stats.totalRemainingHours / dailyHours.value)
}

const confirmReplan = () => {
  if (selectedGoalId.value && dailyHours.value > 0) {
    store.replanTask(selectedGoalId.value, startDate.value, dailyHours.value)
    showModal.value = false
    selectedGoalId.value = ''
  }
}
</script>

<template>
  <div class="card">
    <h2 style="margin-bottom: 20px; color: #1f2937;">🔄 任务重新规划</h2>
    
    <div v-if="goals.length === 0" class="empty-plan">
      暂无学习目标，请先创建目标
    </div>
    
    <div v-else class="replan-list">
      <div
        v-for="goal in goals"
        :key="goal.id"
        class="replan-item"
      >
        <div class="replan-info">
          <div class="replan-goal-name">{{ goal.name }}</div>
          <div class="replan-stats">
            <span class="stat-item">剩余: {{ getGoalStats(goal.id).totalRemainingHours }}h</span>
            <span class="stat-item">剩余天数: {{ getGoalStats(goal.id).currentDays }}天</span>
            <span class="stat-item">当前日均: {{ getGoalStats(goal.id).currentAvg }}h</span>
          </div>
        </div>
        <button
          @click="openReplanModal(goal.id)"
          class="btn btn-primary"
          style="padding: 6px 12px; font-size: 13px;"
          :disabled="getGoalStats(goal.id).currentDays === 0"
        >
          重新规划
        </button>
      </div>
    </div>

    <div v-if="showModal" class="modal-overlay" @click="showModal = false">
      <div class="modal-content" @click.stop>
        <h3 style="margin-bottom: 12px;">🔄 重新规划任务</h3>
        <p style="margin-bottom: 20px; color: #6b7280; font-size: 14px;">
          设置每日学习时长，系统将自动重新分配所有剩余任务
        </p>
        
        <div style="background: #f9fafb; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
          <div style="margin-bottom: 16px;">
            <label style="display: block; margin-bottom: 8px; font-size: 14px; color: #374151;">
              开始日期
            </label>
            <input
              v-model="startDate"
              type="date"
              style="width: 100%;"
            />
          </div>
          
          <div style="margin-bottom: 16px;">
            <label style="display: block; margin-bottom: 8px; font-size: 14px; color: #374151;">
              每日学习时长
            </label>
            <div style="display: flex; align-items: center; gap: 12px;">
              <button
                @click="dailyHours = Math.max(0.5, dailyHours - 0.5)"
                class="btn btn-secondary"
                style="width: 40px; height: 40px; padding: 0;"
              >
                -
              </button>
              <span style="min-width: 80px; text-align: center; font-size: 20px; font-weight: 600;">
                {{ dailyHours }}h
              </span>
              <button
                @click="dailyHours = dailyHours + 0.5"
                class="btn btn-secondary"
                style="width: 40px; height: 40px; padding: 0;"
              >
                +
              </button>
            </div>
          </div>
          
          <div style="padding-top: 16px; border-top: 1px solid #e5e7eb;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span>剩余总时长：</span>
              <strong>{{ getGoalStats(selectedGoalId).totalRemainingHours }}h</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span>原计划天数：</span>
              <span>{{ getGoalStats(selectedGoalId).currentDays }}天</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span>新计划天数：</span>
              <strong style="color: #667eea;">{{ getNewDays() }}天</strong>
            </div>
          </div>
        </div>
        
        <p style="margin-bottom: 20px; color: #8b5cf6; font-size: 13px;">
          💡 总学习时长保持不变，系统将自动跳过锁定日期（如周末）重新分配所有任务
        </p>
        
        <div style="display: flex; gap: 12px; justify-content: flex-end;">
          <button @click="showModal = false" class="btn btn-secondary">取消</button>
          <button
            @click="confirmReplan"
            class="btn btn-primary"
          >
            确认重新规划
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.replan-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.replan-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  background: #f9fafb;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.replan-info {
  flex: 1;
}

.replan-goal-name {
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 6px;
}

.replan-stats {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: #6b7280;
}

.stat-item {
  background: white;
  padding: 2px 8px;
  border-radius: 4px;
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
}

.empty-plan {
  text-align: center;
  padding: 30px;
  color: #9ca3af;
  font-size: 14px;
}
</style>
