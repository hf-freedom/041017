import { reactive, computed } from 'vue'
import dayjs from 'dayjs'
import type { AppState, Goal, Phase, WeekPlan, DayPlan, HandleUncompletedType, LockedDate } from '../types'

const STORAGE_KEY = 'study-plan-data'

function loadState(): Partial<AppState> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : {}
  } catch {
    return {}
  }
}

function saveState(state: AppState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

const savedState = loadState()

const state = reactive<AppState>({
  goals: savedState.goals || [],
  phases: savedState.phases || [],
  weekPlans: savedState.weekPlans || [],
  dayPlans: savedState.dayPlans || [],
  currentDate: savedState.currentDate || dayjs().format('YYYY-MM-DD'),
  goalLockedDates: savedState.goalLockedDates || []
})

export function useStore() {
  const setCurrentDate = (date: string) => {
    state.currentDate = date
    saveState(state)
  }

  const createGoal = (name: string, totalHours: number, totalDays: number, startDate: string) => {
    const goalId = `goal-${Date.now()}`
    const goal: Goal = {
      id: goalId,
      name,
      totalHours,
      totalDays,
      startDate,
      createdAt: dayjs().toISOString()
    }
    state.goals.push(goal)
    splitGoal(goal)
    saveState(state)
  }

  const splitGoal = (goal: Goal) => {
    const phaseCount = Math.ceil(goal.totalDays / 30)
    const weekCount = Math.ceil(goal.totalDays / 7)
    const hoursPerDay = goal.totalHours / goal.totalDays
    
    for (let i = 0; i < phaseCount; i++) {
      const phaseStart = dayjs(goal.startDate).add(i * 30, 'day')
      const phaseEnd = dayjs(phaseStart).add(29, 'day')
      const phaseDays = Math.min(30, dayjs(goal.startDate).add(goal.totalDays - 1, 'day').diff(phaseStart, 'day') + 1)
      const phase: Phase = {
        id: `phase-${goal.id}-${i}`,
        goalId: goal.id,
        name: `阶段${i + 1}`,
        phaseNumber: i + 1,
        startDate: phaseStart.format('YYYY-MM-DD'),
        endDate: phaseEnd.format('YYYY-MM-DD'),
        totalHours: Math.round(hoursPerDay * phaseDays * 10) / 10
      }
      state.phases.push(phase)
    }

    for (let i = 0; i < weekCount; i++) {
      const weekStart = dayjs(goal.startDate).add(i * 7, 'day')
      const weekEnd = dayjs(weekStart).add(6, 'day')
      const weekDays = Math.min(7, dayjs(goal.startDate).add(goal.totalDays - 1, 'day').diff(weekStart, 'day') + 1)
      const phaseId = `phase-${goal.id}-${Math.floor(i / 4)}`
      const weekPlan: WeekPlan = {
        id: `week-${goal.id}-${i}`,
        goalId: goal.id,
        phaseId,
        weekNumber: i + 1,
        startDate: weekStart.format('YYYY-MM-DD'),
        endDate: weekEnd.format('YYYY-MM-DD'),
        totalHours: Math.round(hoursPerDay * weekDays * 10) / 10
      }
      state.weekPlans.push(weekPlan)

      for (let d = 0; d < weekDays; d++) {
        const dayDate = dayjs(weekStart).add(d, 'day')
        const dayPlan: DayPlan = {
          id: `day-${goal.id}-${i}-${d}`,
          goalId: goal.id,
          weekId: weekPlan.id,
          date: dayDate.format('YYYY-MM-DD'),
          hours: Math.round(hoursPerDay * 10) / 10,
          status: 'pending'
        }
        state.dayPlans.push(dayPlan)
      }
    }
  }

  const markDayComplete = (dayPlanId: string, completed: boolean) => {
    const dayPlan = state.dayPlans.find(d => d.id === dayPlanId)
    if (dayPlan) {
      if (completed) {
        dayPlan.status = 'completed'
        dayPlan.completedAt = dayjs().toISOString()
      } else {
        dayPlan.status = 'pending'
      }
      saveState(state)
    }
  }

  const handleUncompleted = (dayPlanId: string, handleType: HandleUncompletedType) => {
    const dayPlan = state.dayPlans.find(d => d.id === dayPlanId)
    if (!dayPlan) return

    if (handleType === 'discard') {
      dayPlan.status = 'skipped'
    } else if (handleType === 'postpone') {
      const goalId = dayPlan.goalId
      const fromDate = dayPlan.date
      
      const affectedPlans = state.dayPlans.filter(d => 
        d.goalId === goalId && 
        d.date >= fromDate
      ).sort((a, b) => dayjs(b.date).diff(dayjs(a.date)))
      
      for (const plan of affectedPlans) {
        const newDate = dayjs(plan.date).add(1, 'day').format('YYYY-MM-DD')
        plan.date = newDate
      }

      const affectedWeeks = state.weekPlans.filter(w =>
        w.goalId === goalId &&
        w.startDate >= fromDate
      )
      
      for (const week of affectedWeeks) {
        week.startDate = dayjs(week.startDate).add(1, 'day').format('YYYY-MM-DD')
        week.endDate = dayjs(week.endDate).add(1, 'day').format('YYYY-MM-DD')
      }

      const affectedPhases = state.phases.filter(p =>
        p.goalId === goalId &&
        p.startDate >= fromDate
      )
      
      for (const phase of affectedPhases) {
        phase.startDate = dayjs(phase.startDate).add(1, 'day').format('YYYY-MM-DD')
        phase.endDate = dayjs(phase.endDate).add(1, 'day').format('YYYY-MM-DD')
      }
      
      const goal = state.goals.find(g => g.id === goalId)
      if (goal) {
        goal.totalDays += 1
      }
    }
    saveState(state)
  }

  const deleteGoal = (goalId: string) => {
    state.goals = state.goals.filter(g => g.id !== goalId)
    state.phases = state.phases.filter(p => p.goalId !== goalId)
    state.weekPlans = state.weekPlans.filter(w => w.goalId !== goalId)
    state.dayPlans = state.dayPlans.filter(d => d.goalId !== goalId)
    saveState(state)
  }

  const getGoalStats = computed(() => {
    const totalHours = state.dayPlans.reduce((sum, d) => sum + d.hours, 0)
    const completedHours = state.dayPlans.filter(d => d.status === 'completed').reduce((sum, d) => sum + d.hours, 0)
    const remainingHours = state.dayPlans.filter(d => d.status === 'pending').reduce((sum, d) => sum + d.hours, 0)
    const completionRate = totalHours > 0 ? Math.round((completedHours / totalHours) * 100) : 0
    const pendingDays = state.dayPlans
      .filter(d => d.status === 'pending')
      .sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))
    
    const avgHoursPerDay = completedHours > 0 
      ? completedHours / state.dayPlans.filter(d => d.status === 'completed').length 
      : 2

    const remainingDays = Math.ceil(remainingHours / avgHoursPerDay)
    const estimatedEndDate = pendingDays.length > 0 
      ? dayjs(pendingDays[0].date).add(remainingDays - 1, 'day').format('YYYY-MM-DD')
      : dayjs(state.currentDate).format('YYYY-MM-DD')

    return {
      totalHours: Math.round(totalHours * 10) / 10,
      completedHours: Math.round(completedHours * 10) / 10,
      remainingHours: Math.round(remainingHours * 10) / 10,
      completionRate,
      estimatedEndDate
    }
  })

  const getDayPlansByDate = (date: string) => {
    return state.dayPlans.filter(d => d.date === date)
  }

  const getWeekPlans = () => {
    const weekStart = dayjs(state.currentDate).startOf('week')
    const days = []
    for (let i = 0; i < 7; i++) {
      const date = dayjs(weekStart).add(i, 'day').format('YYYY-MM-DD')
      days.push({
        date,
        plans: getDayPlansByDate(date),
        isToday: date === state.currentDate
      })
    }
    return days
  }

  const getGoalLockedDates = (goalId: string): LockedDate[] => {
    const goalLocked = state.goalLockedDates.find(gl => gl.goalId === goalId)
    return goalLocked ? goalLocked.lockedDates : []
  }

  const setGoalLockedDates = (goalId: string, lockedDates: LockedDate[]) => {
    const existingIndex = state.goalLockedDates.findIndex(gl => gl.goalId === goalId)
    if (existingIndex >= 0) {
      state.goalLockedDates[existingIndex].lockedDates = lockedDates
    } else {
      state.goalLockedDates.push({ goalId, lockedDates })
    }

    const goal = state.goals.find(g => g.id === goalId)
    if (goal) {
      rescheduleGoal(goalId)
    }
    saveState(state)
  }

  const isDateLocked = (date: string, goalId: string): boolean => {
    const lockedDates = getGoalLockedDates(goalId)
    if (lockedDates.length === 0) return false
    const dayOfWeek = dayjs(date).day()
    return lockedDates.some(ld => ld.dayOfWeek === dayOfWeek)
  }

  const rescheduleGoal = (goalId: string, fromDate?: string, newHoursPerDay?: number) => {
    const goal = state.goals.find(g => g.id === goalId)
    if (!goal) return

    const startFrom = fromDate || goal.startDate
    const remainingPlans = state.dayPlans.filter(d =>
      d.goalId === goalId &&
      d.date >= startFrom &&
      d.status === 'pending'
    ).sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))

    if (remainingPlans.length === 0) return

    const totalRemainingHours = remainingPlans.reduce((sum, p) => sum + p.hours, 0)
    const lockedDates = getGoalLockedDates(goalId)

    // 计算新的每天学习时长
    const currentHoursPerDay = totalRemainingHours / remainingPlans.length
    const targetHoursPerDay = newHoursPerDay || currentHoursPerDay

    // 根据新的每天时长计算需要多少天
    const neededDays = Math.max(1, Math.ceil(totalRemainingHours / targetHoursPerDay))

    // 收集足够的可用日期（排除锁定的日期）
    const availableDates: string[] = []
    let currentDate = dayjs(startFrom)
    const maxSearchDays = 365

    while (availableDates.length < neededDays && availableDates.length < maxSearchDays) {
      const dayOfWeek = currentDate.day()
      const isLocked = lockedDates.some(ld => ld.dayOfWeek === dayOfWeek)

      if (!isLocked) {
        availableDates.push(currentDate.format('YYYY-MM-DD'))
      }
      currentDate = currentDate.add(1, 'day')
    }

    // 重新分配任务
    // 策略：将剩余任务均匀分配到可用日期上
    const actualDays = availableDates.length
    const actualHoursPerDay = totalRemainingHours / actualDays

    // 创建新的日计划数组
    const newDayPlans: DayPlan[] = []

    for (let i = 0; i < actualDays; i++) {
      // 计算这一天应该分配多少小时
      const startHourIndex = Math.floor((i * remainingPlans.length) / actualDays)
      const endHourIndex = Math.floor(((i + 1) * remainingPlans.length) / actualDays)
      const dayHours = remainingPlans
        .slice(startHourIndex, endHourIndex)
        .reduce((sum, p) => sum + p.hours, 0)

      // 使用第一个被合并任务的ID，或者创建新ID
      const firstPlan = remainingPlans[startHourIndex]
      const newPlan: DayPlan = {
        id: firstPlan ? firstPlan.id : `day-${goalId}-new-${i}`,
        goalId: goalId,
        weekId: '', // 稍后更新
        date: availableDates[i],
        hours: Math.round(dayHours * 10) / 10 || Math.round(actualHoursPerDay * 10) / 10,
        status: 'pending'
      }
      newDayPlans.push(newPlan)
    }

    // 删除旧的待完成任务
    state.dayPlans = state.dayPlans.filter(d =>
      !(d.goalId === goalId && d.date >= startFrom && d.status === 'pending')
    )

    // 添加新的日计划
    state.dayPlans.push(...newDayPlans)

    // 重新排序所有日计划
    state.dayPlans.sort((a, b) => {
      if (a.goalId !== b.goalId) return a.goalId.localeCompare(b.goalId)
      return dayjs(a.date).diff(dayjs(b.date))
    })

    // 更新目标的总天数和总时长
    const goalDayPlans = state.dayPlans.filter(d => d.goalId === goalId).sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))
    const firstDay = goalDayPlans[0]
    const lastDay = goalDayPlans[goalDayPlans.length - 1]

    if (firstDay && lastDay) {
      goal.startDate = firstDay.date
      goal.totalDays = dayjs(lastDay.date).diff(dayjs(firstDay.date), 'day') + 1
      goal.totalHours = goalDayPlans.reduce((sum, d) => sum + d.hours, 0)
    }

    // 删除并重新生成周计划
    state.weekPlans = state.weekPlans.filter(w => w.goalId !== goalId)

    const newWeekCount = Math.ceil(goal.totalDays / 7)
    for (let i = 0; i < newWeekCount; i++) {
      const weekStart = dayjs(goal.startDate).add(i * 7, 'day')
      const weekEnd = dayjs(weekStart).add(6, 'day')
      const weekDayPlans = state.dayPlans.filter(d =>
        d.goalId === goalId &&
        d.date >= weekStart.format('YYYY-MM-DD') &&
        d.date <= weekEnd.format('YYYY-MM-DD')
      )
      const weekTotalHours = weekDayPlans.reduce((sum, p) => sum + p.hours, 0)

      const phaseIndex = Math.floor(i / 4)
      const weekPlan: WeekPlan = {
        id: `week-${goal.id}-${i}`,
        goalId: goal.id,
        phaseId: `phase-${goal.id}-${phaseIndex}`,
        weekNumber: i + 1,
        startDate: weekStart.format('YYYY-MM-DD'),
        endDate: weekEnd.format('YYYY-MM-DD'),
        totalHours: Math.round(weekTotalHours * 10) / 10
      }
      state.weekPlans.push(weekPlan)

      // 更新日计划的weekId
      weekDayPlans.forEach(plan => {
        plan.weekId = weekPlan.id
      })
    }

    // 删除并重新生成阶段计划
    state.phases = state.phases.filter(p => p.goalId !== goalId)

    const newPhaseCount = Math.max(1, Math.ceil(goal.totalDays / 30))
    for (let i = 0; i < newPhaseCount; i++) {
      const phaseStart = dayjs(goal.startDate).add(i * 30, 'day')
      const phaseEnd = dayjs(phaseStart).add(29, 'day')
      const phaseDayPlans = state.dayPlans.filter(d =>
        d.goalId === goalId &&
        d.date >= phaseStart.format('YYYY-MM-DD') &&
        d.date <= phaseEnd.format('YYYY-MM-DD')
      )
      const phaseTotalHours = phaseDayPlans.reduce((sum, p) => sum + p.hours, 0)

      const phase: Phase = {
        id: `phase-${goal.id}-${i}`,
        goalId: goal.id,
        name: `阶段${i + 1}`,
        phaseNumber: i + 1,
        startDate: phaseStart.format('YYYY-MM-DD'),
        endDate: phaseEnd.format('YYYY-MM-DD'),
        totalHours: Math.round(phaseTotalHours * 10) / 10
      }
      state.phases.push(phase)
    }

    // 更新周计划的phaseId
    state.weekPlans.filter(w => w.goalId === goalId).forEach(w => {
      const phaseIndex = Math.floor((w.weekNumber - 1) / 4)
      w.phaseId = `phase-${goalId}-${phaseIndex}`
    })

    saveState(state)
  }

  const adjustGoalHours = (goalId: string, fromDate: string, hoursAdjustment: number) => {
    const goal = state.goals.find(g => g.id === goalId)
    if (!goal) return

    const remainingPlans = state.dayPlans.filter(d =>
      d.goalId === goalId &&
      d.date >= fromDate &&
      d.status === 'pending'
    )

    if (remainingPlans.length === 0) return

    const currentTotalHours = remainingPlans.reduce((sum, p) => sum + p.hours, 0)
    const newTotalHours = Math.max(0.5, currentTotalHours + hoursAdjustment)
    const newHoursPerDay = newTotalHours / remainingPlans.length

    rescheduleGoal(goalId, fromDate, newHoursPerDay)
  }

  return {
    state,
    createGoal,
    markDayComplete,
    handleUncompleted,
    deleteGoal,
    setCurrentDate,
    getGoalStats,
    getDayPlansByDate,
    getWeekPlans,
    getGoalLockedDates,
    setGoalLockedDates,
    isDateLocked,
    rescheduleGoal,
    adjustGoalHours
  }
}
