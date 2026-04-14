import { reactive, computed } from 'vue'
import dayjs from 'dayjs'
import type { AppState, Goal, Phase, WeekPlan, DayPlan, HandleUncompletedType, DateLock } from '../types'

const STORAGE_KEY = 'study-plan-data'

const DEFAULT_DATE_LOCKS: DateLock[] = [
  { id: 'lock-0', dayOfWeek: 0, enabled: false, label: '周日' },
  { id: 'lock-1', dayOfWeek: 1, enabled: false, label: '周一' },
  { id: 'lock-2', dayOfWeek: 2, enabled: false, label: '周二' },
  { id: 'lock-3', dayOfWeek: 3, enabled: false, label: '周三' },
  { id: 'lock-4', dayOfWeek: 4, enabled: false, label: '周四' },
  { id: 'lock-5', dayOfWeek: 5, enabled: false, label: '周五' },
  { id: 'lock-6', dayOfWeek: 6, enabled: false, label: '周六' }
]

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
  dateLocks: savedState.dateLocks || DEFAULT_DATE_LOCKS
})

export function useStore() {
  const setCurrentDate = (date: string) => {
    state.currentDate = date
    saveState(state)
  }

  const isDateLocked = (date: string): boolean => {
    const dayOfWeek = dayjs(date).day()
    const lock = state.dateLocks.find(l => l.dayOfWeek === dayOfWeek)
    return lock?.enabled || false
  }

  const getNextAvailableDate = (fromDate: string): string => {
    let checkDate = dayjs(fromDate).add(1, 'day')
    let maxIterations = 365
    while (maxIterations > 0) {
      const dateStr = checkDate.format('YYYY-MM-DD')
      if (!isDateLocked(dateStr)) {
        return dateStr
      }
      checkDate = checkDate.add(1, 'day')
      maxIterations--
    }
    return checkDate.format('YYYY-MM-DD')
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

  const getFirstAvailableDate = (fromDate: string): string => {
    let checkDate = dayjs(fromDate)
    let maxIterations = 365
    while (maxIterations > 0) {
      const dateStr = checkDate.format('YYYY-MM-DD')
      if (!isDateLocked(dateStr)) {
        return dateStr
      }
      checkDate = checkDate.add(1, 'day')
      maxIterations--
    }
    return checkDate.format('YYYY-MM-DD')
  }

  const splitGoal = (goal: Goal) => {
    const hoursPerDay = goal.totalHours / goal.totalDays
    
    const phaseCount = Math.ceil(goal.totalDays / 30)
    for (let i = 0; i < phaseCount; i++) {
      const phase: Phase = {
        id: `phase-${goal.id}-${i}`,
        goalId: goal.id,
        name: `阶段${i + 1}`,
        phaseNumber: i + 1,
        startDate: '',
        endDate: '',
        totalHours: 0
      }
      state.phases.push(phase)
    }

    const weekCount = Math.ceil(goal.totalDays / 7)
    for (let i = 0; i < weekCount; i++) {
      const weekPlan: WeekPlan = {
        id: `week-${goal.id}-${i}`,
        goalId: goal.id,
        phaseId: `phase-${goal.id}-${Math.floor(i / 4)}`,
        weekNumber: i + 1,
        startDate: '',
        endDate: '',
        totalHours: 0
      }
      state.weekPlans.push(weekPlan)
    }

    let currentDate = dayjs(getFirstAvailableDate(goal.startDate))
    const dayPlans: DayPlan[] = []
    
    for (let i = 0; i < goal.totalDays; i++) {
      while (isDateLocked(currentDate.format('YYYY-MM-DD'))) {
        currentDate = currentDate.add(1, 'day')
      }
      
      const weekIndex = Math.floor(i / 7)
      const weekPlan = state.weekPlans.find(w => w.goalId === goal.id && w.weekNumber === weekIndex + 1)
      
      const dayPlan: DayPlan = {
        id: `day-${goal.id}-${i}-${Date.now()}`,
        goalId: goal.id,
        weekId: weekPlan?.id || '',
        date: currentDate.format('YYYY-MM-DD'),
        hours: Math.round(hoursPerDay * 10) / 10,
        status: 'pending'
      }
      dayPlans.push(dayPlan)
      currentDate = currentDate.add(1, 'day')
    }
    
    state.dayPlans.push(...dayPlans)
    
    const phases = state.phases.filter(p => p.goalId === goal.id).sort((a, b) => a.phaseNumber - b.phaseNumber)
    const weeks = state.weekPlans.filter(w => w.goalId === goal.id).sort((a, b) => a.weekNumber - b.weekNumber)
    
    for (let i = 0; i < phases.length; i++) {
      const startIdx = i * 30
      const endIdx = Math.min(startIdx + 30, dayPlans.length) - 1
      if (startIdx < dayPlans.length) {
        phases[i].startDate = dayPlans[startIdx].date
        phases[i].endDate = dayPlans[Math.min(endIdx, dayPlans.length - 1)].date
        phases[i].totalHours = Math.round(hoursPerDay * (endIdx - startIdx + 1) * 10) / 10
      }
    }
    
    for (let i = 0; i < weeks.length; i++) {
      const startIdx = i * 7
      const endIdx = Math.min(startIdx + 7, dayPlans.length) - 1
      if (startIdx < dayPlans.length) {
        weeks[i].startDate = dayPlans[startIdx].date
        weeks[i].endDate = dayPlans[Math.min(endIdx, dayPlans.length - 1)].date
        weeks[i].totalHours = Math.round(hoursPerDay * (endIdx - startIdx + 1) * 10) / 10
      }
    }
    
    if (dayPlans.length > 0) {
      goal.startDate = dayPlans[0].date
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

  const toggleDateLock = (dayOfWeek: number) => {
    const lock = state.dateLocks.find(l => l.dayOfWeek === dayOfWeek)
    if (lock) {
      const wasEnabled = lock.enabled
      lock.enabled = !lock.enabled
      
      if (!wasEnabled && lock.enabled) {
        rescheduleTasksForDateLock(dayOfWeek)
      }
      
      saveState(state)
    }
  }

  const rescheduleTasksForDateLock = (lockedDayOfWeek: number) => {
    const goals = state.goals
    
    for (const goal of goals) {
      const lockedPlans = state.dayPlans.filter(d => 
        d.goalId === goal.id && 
        d.status === 'pending' &&
        dayjs(d.date).day() === lockedDayOfWeek
      )
      
      if (lockedPlans.length === 0) continue
      
      for (const lockedPlan of lockedPlans) {
        const newDate = getNextAvailableDate(lockedPlan.date)
        const oldDate = lockedPlan.date
        
        const affectedPlans = state.dayPlans.filter(d => 
          d.goalId === goal.id && 
          d.status === 'pending' &&
          d.date > oldDate
        ).sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))
        
        lockedPlan.date = newDate
        
        for (const plan of affectedPlans) {
          if (dayjs(plan.date).isBefore(dayjs(newDate)) || plan.date === newDate) {
            const nextDate = getNextAvailableDate(plan.date)
            plan.date = nextDate
          }
        }
      }
      
      updateGoalDates(goal.id)
    }
  }

  const updateGoalDates = (goalId: string) => {
    const goalPlans = state.dayPlans
      .filter(d => d.goalId === goalId)
      .sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))
    
    if (goalPlans.length === 0) return
    
    const goal = state.goals.find(g => g.id === goalId)
    if (goal) {
      goal.startDate = goalPlans[0].date
      goal.totalDays = goalPlans.length
    }
    
    const phases = state.phases.filter(p => p.goalId === goalId).sort((a, b) => a.phaseNumber - b.phaseNumber)
    const weeks = state.weekPlans.filter(w => w.goalId === goalId).sort((a, b) => a.weekNumber - b.weekNumber)
    
    const pendingPlans = goalPlans.filter(p => p.status === 'pending')
    const daysPerPhase = 30
    const daysPerWeek = 7
    
    for (let i = 0; i < pendingPlans.length; i++) {
      const plan = pendingPlans[i]
      const weekIndex = Math.floor(i / daysPerWeek)
      const phaseIndex = Math.floor(i / daysPerPhase)
      
      if (weeks[weekIndex]) {
        plan.weekId = weeks[weekIndex].id
      }
    }
    
    let planIndex = 0
    for (const phase of phases) {
      const startIdx = (phase.phaseNumber - 1) * daysPerPhase
      const endIdx = Math.min(startIdx + daysPerPhase, pendingPlans.length)
      if (startIdx < pendingPlans.length) {
        phase.startDate = pendingPlans[startIdx].date
        phase.endDate = pendingPlans[Math.min(endIdx - 1, pendingPlans.length - 1)].date
      }
    }
    
    planIndex = 0
    for (const week of weeks) {
      const startIdx = (week.weekNumber - 1) * daysPerWeek
      const endIdx = Math.min(startIdx + daysPerWeek, pendingPlans.length)
      if (startIdx < pendingPlans.length) {
        week.startDate = pendingPlans[startIdx].date
        week.endDate = pendingPlans[Math.min(endIdx - 1, pendingPlans.length - 1)].date
      }
    }
  }

  const setDateLock = (dayOfWeek: number, enabled: boolean) => {
    const lock = state.dateLocks.find(l => l.dayOfWeek === dayOfWeek)
    if (lock) {
      lock.enabled = enabled
      saveState(state)
    }
  }

  const getLockedDays = computed(() => {
    return state.dateLocks.filter(l => l.enabled).map(l => l.dayOfWeek)
  })

  const replanTask = (goalId: string, newHoursPerDay: number) => {
    const goal = state.goals.find(g => g.id === goalId)
    if (!goal || newHoursPerDay <= 0) return

    const pendingPlans = state.dayPlans
      .filter(d => d.goalId === goalId && d.status === 'pending')
      .sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))

    if (pendingPlans.length === 0) return

    const totalHours = pendingPlans.reduce((sum, p) => sum + p.hours, 0)
    const newDaysCount = Math.ceil(totalHours / newHoursPerDay)
    
    const firstPendingDate = pendingPlans[0].date
    const existingPendingIds = new Set(pendingPlans.map(p => p.id))
    
    state.dayPlans = state.dayPlans.filter(d => !existingPendingIds.has(d.id))
    
    const newPlans: DayPlan[] = []
    let currentDate = dayjs(firstPendingDate)
    let remainingHours = totalHours
    
    for (let i = 0; i < newDaysCount; i++) {
      while (isDateLocked(currentDate.format('YYYY-MM-DD'))) {
        currentDate = currentDate.add(1, 'day')
      }
      
      const hoursForDay = Math.min(newHoursPerDay, remainingHours)
      const planId = `day-${goalId}-replan-${i}-${Date.now()}`
      
      const weekNumber = Math.floor(i / 7) + 1
      const weekId = `week-${goalId}-${weekNumber - 1}`
      
      newPlans.push({
        id: planId,
        goalId: goalId,
        weekId: weekId,
        date: currentDate.format('YYYY-MM-DD'),
        hours: Math.round(hoursForDay * 10) / 10,
        status: 'pending'
      })
      
      remainingHours -= hoursForDay
      currentDate = currentDate.add(1, 'day')
    }
    
    state.dayPlans.push(...newPlans)
    
    goal.totalDays = state.dayPlans.filter(d => d.goalId === goalId).length
    goal.totalHours = totalHours
    
    updateGoalDates(goalId)
    
    saveState(state)
  }

  const replanTaskFromDay = (goalId: string, fromDate: string, newHoursPerDay: number) => {
    const goal = state.goals.find(g => g.id === goalId)
    if (!goal || newHoursPerDay <= 0) return

    const beforePlans = state.dayPlans
      .filter(d => d.goalId === goalId && d.status !== 'pending')
      .sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))

    const pendingPlans = state.dayPlans
      .filter(d => d.goalId === goalId && d.status === 'pending' && d.date >= fromDate)
      .sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))

    if (pendingPlans.length === 0) return

    const totalHours = pendingPlans.reduce((sum, p) => sum + p.hours, 0)
    const newDaysCount = Math.ceil(totalHours / newHoursPerDay)
    
    const existingPendingIds = new Set(pendingPlans.map(p => p.id))
    state.dayPlans = state.dayPlans.filter(d => !existingPendingIds.has(d.id))
    
    const newPlans: DayPlan[] = []
    let currentDate = dayjs(fromDate)
    let remainingHours = totalHours
    
    for (let i = 0; i < newDaysCount; i++) {
      while (isDateLocked(currentDate.format('YYYY-MM-DD'))) {
        currentDate = currentDate.add(1, 'day')
      }
      
      const hoursForDay = Math.min(newHoursPerDay, remainingHours)
      const planId = `day-${goalId}-replan-${i}-${Date.now()}`
      
      const weekNumber = Math.floor(i / 7) + 1
      const weekId = `week-${goalId}-${weekNumber - 1}`
      
      newPlans.push({
        id: planId,
        goalId: goalId,
        weekId: weekId,
        date: currentDate.format('YYYY-MM-DD'),
        hours: Math.round(hoursForDay * 10) / 10,
        status: 'pending'
      })
      
      remainingHours -= hoursForDay
      currentDate = currentDate.add(1, 'day')
    }
    
    state.dayPlans.push(...newPlans)
    
    goal.totalDays = state.dayPlans.filter(d => d.goalId === goalId).length
    
    updateGoalDates(goalId)
    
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

  const getGoalPendingPlans = (goalId: string) => {
    return state.dayPlans
      .filter(d => d.goalId === goalId && d.status === 'pending')
      .sort((a, b) => dayjs(a.date).diff(dayjs(b.date)))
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
    toggleDateLock,
    setDateLock,
    isDateLocked,
    getLockedDays,
    replanTask,
    replanTaskFromDay,
    getGoalPendingPlans,
    getNextAvailableDate
  }
}
