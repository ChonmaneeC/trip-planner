'use client'
import { useState } from 'react'

const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December']
const DAYS_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

type CalendarViewProps = {
  members: any[]
  availability: any
  selectedMonths: { year: number, month: number }[]
}

export default function CalendarView({ members, availability, selectedMonths }: CalendarViewProps) {
  const [currentMonthIndex, setCurrentMonthIndex] = useState(0)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  if (selectedMonths.length === 0) return null

  // Calculate good/acceptable dates for each month
  const allBestDays: Array<{ date: string, available: string[], unavailable: string[], tentative: string[] }> = []
  const allOkayDays: Array<{ date: string, available: string[], unavailable: string[], tentative: string[] }> = []

  selectedMonths.forEach(({ year, month }) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      let availableCount = 0
      const availableMembers: string[] = []
      const unavailableMembers: string[] = []
      const tentativeMembers: string[] = []
      
      members.forEach(member => {
        const status = availability[member.user_id]?.[dateStr] || ''
        const name = member.profiles?.display_name || 'Unknown'
        
        if (status === 'available') {
          availableCount += 1
          availableMembers.push(name)
        } else if (status === 'afternoon' || status === 'morning' || status === 'evening') {
          availableCount += 0.5
          availableMembers.push(`${name} (${status === 'morning' ? 'morning' : status === 'afternoon' ? 'afternoon' : 'evening'})`)
        } else if (status === 'tentative') {
          availableCount += 0.5
          tentativeMembers.push(name)
        } else {
          unavailableMembers.push(name)
        }
      })
      
      const score = members.length > 0 ? (availableCount / members.length) : 0
      
      if (score >= 0.8) {
        allBestDays.push({ date: dateStr, available: availableMembers, unavailable: unavailableMembers, tentative: tentativeMembers })
      } else if (score >= 0.5) {
        allOkayDays.push({ date: dateStr, available: availableMembers, unavailable: unavailableMembers, tentative: tentativeMembers })
      }
    }
  })

  const { year, month } = selectedMonths[currentMonthIndex]
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayOfWeek = new Date(year, month, 1).getDay()
  
  const dayScores: { [day: number]: { score: number, available: string[], unavailable: string[], tentative: string[] } } = {}
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    let score = 0
    const availableMembers: string[] = []
    const unavailableMembers: string[] = []
    const tentativeMembers: string[] = []
    
    members.forEach(member => {
      const status = availability[member.user_id]?.[dateStr] || ''
      const name = member.profiles?.display_name || 'Unknown'
      
      if (status === 'available') {
        score += 1
        availableMembers.push(name)
      } else if (status === 'afternoon' || status === 'morning' || status === 'evening') {
        score += 0.5
        availableMembers.push(`${name} (${status === 'morning' ? 'morning' : status === 'afternoon' ? 'afternoon' : 'evening'})`)
      } else if (status === 'tentative') {
        score += 0.5
        tentativeMembers.push(name)
      } else {
        unavailableMembers.push(name)
      }
    })
    
    dayScores[d] = { 
      score: members.length > 0 ? (score / members.length) : 0,
      available: availableMembers,
      unavailable: unavailableMembers,
      tentative: tentativeMembers
    }
  }

  const calendarDays = []
  for (let i = 0; i < firstDayOfWeek; i++) {
    calendarDays.push(null)
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d)
  }

  function formatDate(dateStr: string) {
    const [y, m, d] = dateStr.split('-')
    return `${parseInt(d)} ${MONTHS_EN [parseInt(m) - 1]}`
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 mb-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">📅 Calendar</h2>
        
        <div className="flex items-center gap-4">
          <button
            onClick={() => setCurrentMonthIndex(Math.max(0, currentMonthIndex - 1))}
            disabled={currentMonthIndex === 0}
            className="p-2 rounded-lg bg-gray-800 border border-gray-700 hover:bg-gray-700 transition-colors disabled:opacity-30"
          >
            ‹
          </button>
          
          <div className="text-white font-semibold min-w-[180px] text-center">
            {MONTHS_EN[month]} {year + 543}
          </div>
          
          <button
            onClick={() => setCurrentMonthIndex(Math.min(selectedMonths.length - 1, currentMonthIndex + 1))}
            disabled={currentMonthIndex === selectedMonths.length - 1}
            className="p-2 rounded-lg bg-gray-800 border border-gray-700 hover:bg-gray-700 transition-colors disabled:opacity-30"
          >
            ›
          </button>
        </div>
      </div>

      <div className="flex gap-3 mb-4 flex-wrap text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-500"></div>
          <span className="text-gray-400">Everyone Available (80%+)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-yellow-500"></div>
          <span className="text-gray-400">Most Available (50-80%)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-red-500"></div>
          <span className="text-gray-400">Least Available (&lt;50%)</span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 mb-6">
        {DAYS_SHORT.map(day => (
          <div key={day} className="text-center text-xs font-semibold text-gray-500 py-2">
            {day}
          </div>
        ))}
        
        {calendarDays.map((day, idx) => {
          if (day === null) return <div key={`empty-${idx}`} />
          
          const { score, available, unavailable, tentative } = dayScores[day]
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const isBest = score >= 0.8
          const dow = new Date(year, month, day).getDay()
          const isWeekend = dow === 0 || dow === 6
          
          return (
            <div
              key={day}
              onClick={() => setSelectedDate(selectedDate === dateStr ? null : dateStr)}
              className={`aspect-square rounded-lg border-2 flex flex-col items-center justify-center cursor-pointer transition-all hover:scale-105 ${
                selectedDate === dateStr
                  ? 'ring-2 ring-blue-500'
                  : ''
              } ${
                isBest
                  ? 'bg-green-500/20 border-green-500/50'
                  : score >= 0.5
                  ? 'bg-yellow-500/20 border-yellow-500/30'
                  : score > 0
                  ? 'bg-red-500/20 border-red-500/30'
                  : 'bg-gray-800 border-gray-700'
              } ${isWeekend ? 'ring-1 ring-gray-600' : ''}`}
              style={{ maxWidth: '80px', maxHeight: '80px' }}
            >
              <div className={`text-base font-bold ${
                isBest ? 'text-green-400' :
                score >= 0.5 ? 'text-yellow-400' :
                score > 0 ? 'text-red-400' :
                'text-gray-400'
              }`}>
                {day}
              </div>
              <div className="text-[9px] text-gray-500 mt-0.5">
                {Math.round(score * 100)}%
              </div>
            </div>
          )
        })}
      </div>

      {/* Day Details */}
      {selectedDate && dayScores[parseInt(selectedDate.split('-')[2])] && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 mb-4">
          <h3 className="font-semibold text-white mb-3">{formatDate(selectedDate)}</h3>
          
          {dayScores[parseInt(selectedDate.split('-')[2])].available.length > 0 && (
            <div className="mb-2">
              <div className="text-xs text-green-400 font-semibold mb-1">✓ Available:</div>
              <div className="text-sm text-gray-300">
                {dayScores[parseInt(selectedDate.split('-')[2])].available.join(', ')}
              </div>
            </div>
          )}

          {dayScores[parseInt(selectedDate.split('-')[2])].tentative.length > 0 && (
            <div className="mb-2">
              <div className="text-xs text-yellow-400 font-semibold mb-1">? Tentative:</div>
              <div className="text-sm text-gray-300">
                {dayScores[parseInt(selectedDate.split('-')[2])].tentative.join(', ')}
              </div>
            </div>
          )}

          {dayScores[parseInt(selectedDate.split('-')[2])].unavailable.length > 0 && (
            <div>
              <div className="text-xs text-red-400 font-semibold mb-1">✗ Unavailable:</div>
              <div className="text-sm text-gray-300">
                {dayScores[parseInt(selectedDate.split('-')[2])].unavailable.join(', ')}
              </div>
            </div>
          )}
        </div>
      )}

      {allBestDays.length > 0 && (
        <div className="mb-4 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
          <div className="text-sm font-semibold text-green-400 mb-2">
            ✨ A day when everyone is free ({allBestDays.length} days)
          </div>
          <div className="flex flex-wrap gap-2">
            {allBestDays.map(({ date }) => (
              <button
                key={date}
                onClick={() => setSelectedDate(date)}
                className="px-3 py-1 bg-green-500/20 border border-green-500/30 rounded-full text-sm text-green-400 font-semibold hover:bg-green-500/30 transition-colors"
              >
                {formatDate(date)}
              </button>
            ))}
          </div>
        </div>
      )}

      {allOkayDays.length > 0 && (
        <div className="mb-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
          <div className="text-sm font-semibold text-yellow-400 mb-2">
            👌 A day when most are available ({allOkayDays.length} days)
          </div>
          <div className="flex flex-wrap gap-2">
            {allOkayDays.map(({ date, unavailable, tentative }) => (
              <button
                key={date}
                onClick={() => setSelectedDate(date)}
                className="px-3 py-1 bg-yellow-500/20 border border-yellow-500/30 rounded-full text-sm text-yellow-400 font-semibold hover:bg-yellow-500/30 transition-colors"
              >
                {formatDate(date)}
                <span className="text-xs ml-1 text-yellow-300">
                  {[...unavailable, ...tentative.map(n => `${n} tentative`)].join(', ')}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-3">
          <div className="text-2xl font-bold text-green-400">{allBestDays.length}</div>
          <div className="text-xs text-gray-400">Days when everyone is free</div>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-3">
          <div className="text-2xl font-bold text-yellow-400">{allOkayDays.length}</div>
          <div className="text-xs text-gray-400">Days when most are available</div>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-3">
          <div className="text-2xl font-bold text-gray-400">
            {selectedMonths.reduce((sum, { year, month }) => 
              sum + new Date(year, month + 1, 0).getDate(), 0
            ) - allBestDays.length - allOkayDays.length}
          </div>
          <div className="text-xs text-gray-400">Other days</div>
        </div>
      </div>
    </div>
  )
}