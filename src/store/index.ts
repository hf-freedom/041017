import { reactive, computed } from 'vue'
import dayjs from 'dayjs'
import type { AppState, Goal, Phase, WeekPlan, DayPlan, HandleUncompletedType, DayOfWeek } from '../types'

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
  lockedDays: savedState.lockedDays || {
    daysOfWeek: [],
    customDates: []
  }
})

function isDateLocked(date: string): boolean {
  const dayOfWeek = dayjs(date).day() as DayOfWeek
  const isLockedDay = state.lockedDays.daysOfWeek.includes(dayOfWeek)
  const isLockedCustom = state.lockedDays.customDates.includes(date)
  return isLockedDay || isLockedCustom
}

function getNextUnlockedDate(startDate: string): string {
  let current = dayjs(startDate)
  let maxAttempts = 365
  while (maxAttempts > 0) {
    if (!isDateLocked(current.format('YYYY-MM-DD'))) {
      return current.format('YYYY-MM-DD')
    }
    current = current.add(1, 'day')
    maxAttempts--
  }
  return startDate
}

export function useStore() {
  const setCurrentDate = (date: string) => {
    state.currentDate = date
    saveState(state)
  }

  const toggleLockedDayOfWeek = (day: DayOfWeek) => {
    const index = state.lockedDays.daysOfWeek.indexOf(day)
    if (index >= 0) {
      state.lockedDays.daysOfWeek.splice(index, 1)
    } else {
      state.lockedDays.daysOfWeek.push(day)
    }
    saveState(state)
  }

  const toggleLockedCustomDate = (date: string) => {
    const index = state.lockedDays.customDates.indexOf(date)
    if (index >= 0) {
      state.lockedDays.customDates.splice(index, 1)
    } else {
      state.lockedDays.customDates.push(date)
    }
    saveState(state)
  }

  const createGoal = (name: string, totalHours: number, totalDays: number, startDate: string) => {
    const goalId = `goal-${Date.now()}`
    const actualStartDate = getNextUnlockedDate(startDate)
    const goal: Goal = {
      id: goalId,
      name,
      totalHours,
      totalDays,
      startDate: actualStartDate,
      createdAt: dayjs().toISOString()
    }
    state.goals.push(goal)
    splitGoal(goal)
    saveState(state)
  }

  const splitGoal = (goal: Goal) => {
    const hoursPerDay = goal.totalHours / goal.totalDays
    const validDates: string[] = []
    let currentDate = dayjs(goal.startDate)
    
    while (validDates.length < goal.totalDays) {
      const dateStr = currentDate.format('YYYY-MM-DD')
      if (!isDateLocked(dateStr)) {
        validDates.push(dateStr)
      }
      currentDate = currentDate.add(1, 'day')
    }

    const phaseCount = Math.ceil(validDates.length / 30)
    const weekCount = Math.ceil(validDates.length / 7)

    for (let i = 0; i < phaseCount; i++) {
      const phaseDates = validDates.slice(i * 30, (i + 1) * 30)
      const phaseStart = phaseDates[0]
      const phaseEnd = phaseDates[phaseDates.length - 1]
      const phase: Phase = {
        id: `phase-${goal.id}-${i}`,
        goalId: goal.id,
        name: `阶段${i + 1}`,
        phaseNumber: i + 1,
        startDate: phaseStart,
        endDate: phaseEnd,
        totalHours: Math.round(hoursPerDay * phaseDates.length * 10) / 10
      }
      state.phases.push(phase)
    }

    for (let i = 0; i < weekCount; i++) {
      const weekDates = validDates.slice(i * 7, (i + 1) * 7)
      const weekStart = weekDates[0]
      const weekEnd = weekDates[weekDates.length - 1]
      const phaseId = `phase-${goal.id}-${Math.floor(i / 4)}`
      const weekPlan: WeekPlan = {
        id: `week-${goal.id}-${i}`,
        goalId: goal.id,
        phaseId,
        weekNumber: i + 1,
        startDate: weekStart,
        endDate: weekEnd,
        totalHours: Math.round(hoursPerDay * weekDates.length * 10) / 10
      }
      state.weekPlans.push(weekPlan)

      for (let d = 0; d < weekDates.length; d++) {
        const dayPlan: DayPlan = {
          id: `day-${goal.id}-${i}-${d}`,
          goalId: goal.id,
          weekId: weekPlan.id,
          date: weekDates[d],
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

  const replanTask = (goalId: string, fromDate: string, dailyHours: number) => {
    const pendingPlans = state.dayPlans.filter(d => 
      d.goalId === goalId && 
      d.date >= fromDate &&
      d.status === 'pending'
    ).sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))

    if (pendingPlans.length === 0) return

    const totalRemainingHours = pendingPlans.reduce((sum, p) => sum + p.hours, 0)
    const newTotalDays = Math.ceil(totalRemainingHours / dailyHours)
    
    const oldIds = pendingPlans.map(p => p.id)
    state.dayPlans = state.dayPlans.filter(d => !oldIds.includes(d.id))

    const validDates: string[] = []
    let currentDate = dayjs(fromDate)
    
    while (validDates.length < newTotalDays) {
      const dateStr = currentDate.format('YYYY-MM-DD')
      if (!isDateLocked(dateStr)) {
        validDates.push(dateStr)
      }
      currentDate = currentDate.add(1, 'day')
    }

    for (let i = 0; i < validDates.length; i++) {
      let hours = dailyHours
      if (i === validDates.length - 1) {
        hours = Math.round((totalRemainingHours - dailyHours * (validDates.length - 1)) * 10) / 10
      }
      
      const weekId = pendingPlans[0]?.weekId || `week-replan-${Date.now()}`
      const dayPlan: DayPlan = {
        id: `day-${goalId}-replan-${i}-${Date.now()}`,
        goalId,
        weekId,
        date: validDates[i],
        hours: Math.max(0.5, Math.round(hours * 10) / 10),
        status: 'pending'
      }
      state.dayPlans.push(dayPlan)
    }

    const goal = state.goals.find(g => g.id === goalId)
    if (goal) {
      const completedDays = state.dayPlans.filter(d => 
        d.goalId === goalId && d.status !== 'pending'
      ).length
      goal.totalDays = completedDays + newTotalDays
    }

    saveState(state)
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
        let newDate = dayjs(plan.date).add(1, 'day').format('YYYY-MM-DD')
        newDate = getNextUnlockedDate(newDate)
        plan.date = newDate
      }

      const affectedWeeks = state.weekPlans.filter(w =>
        w.goalId === goalId &&
        w.startDate >= fromDate
      )
      
      for (const week of affectedWeeks) {
        let newStart = dayjs(week.startDate).add(1, 'day').format('YYYY-MM-DD')
        let newEnd = dayjs(week.endDate).add(1, 'day').format('YYYY-MM-DD')
        week.startDate = getNextUnlockedDate(newStart)
        week.endDate = getNextUnlockedDate(newEnd)
      }

      const affectedPhases = state.phases.filter(p =>
        p.goalId === goalId &&
        p.startDate >= fromDate
      )
      
      for (const phase of affectedPhases) {
        let newStart = dayjs(phase.startDate).add(1, 'day').format('YYYY-MM-DD')
        let newEnd = dayjs(phase.endDate).add(1, 'day').format('YYYY-MM-DD')
        phase.startDate = getNextUnlockedDate(newStart)
        phase.endDate = getNextUnlockedDate(newEnd)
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
        isToday: date === state.currentDate,
        isLocked: isDateLocked(date)
      })
    }
    return days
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
    toggleLockedDayOfWeek,
    toggleLockedCustomDate,
    replanTask,
    isDateLocked
  }
}
