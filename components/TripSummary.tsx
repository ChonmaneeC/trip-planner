'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const MONTHS_TH = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม']
const DAYS_TH = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์']

type TripSummaryProps = {
  tripId: string
  isOwner: boolean
}

export default function TripSummary({ tripId, isOwner }: TripSummaryProps) {
  const [trip, setTrip] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    loadTrip()
  }, [tripId])

  async function loadTrip() {
    try {
      const { data } = await supabase
        .from('trips')
        .select('finalized_dates, finalized_at')
        .eq('id', tripId)
        .single()

      setTrip(data)
      setLoading(false)
    } catch (err) {
      console.error('Load trip error:', err)
      setLoading(false)
    }
  }

  async function clearSummary() {
    if (!confirm('ยกเลิกผลสรุปและเปิดโหวตใหม่?')) return

    try {
      const { error } = await supabase
        .from('trips')
        .update({
          finalized_dates: null,
          finalized_at: null
        })
        .eq('id', tripId)

      if (error) throw error
      window.location.reload()
    } catch (err: any) {
      console.error('Clear error:', err)
      alert(err.message || 'เกิดข้อผิดพลาด')
    }
  }

  function formatDate(dateStr: string) {
    const date = new Date(dateStr)
    const d = date.getDate()
    const m = date.getMonth()
    const y = date.getFullYear()
    const dow = date.getDay()
    return `${DAYS_TH[dow]}ที่ ${d} ${MONTHS_TH[m]} ${y + 543}`
  }

  function formatShortDate(dateStr: string) {
    const date = new Date(dateStr)
    const d = date.getDate()
    const m = date.getMonth()
    return `${d} ${MONTHS_TH[m]}`
  }

  // แปลง array ของวันเป็นช่วงวัน
  function groupConsecutiveDates(dates: string[]) {
    if (!dates || dates.length === 0) return []
    
    const sorted = [...dates].sort()
    const groups: Array<{ start: string, end: string }> = []
    let currentStart = sorted[0]
    let currentEnd = sorted[0]

    for (let i = 1; i < sorted.length; i++) {
      const prevDate = new Date(sorted[i - 1])
      const currDate = new Date(sorted[i])
      const diffDays = (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24)

      if (diffDays === 1) {
        currentEnd = sorted[i]
      } else {
        groups.push({ start: currentStart, end: currentEnd })
        currentStart = sorted[i]
        currentEnd = sorted[i]
      }
    }
    groups.push({ start: currentStart, end: currentEnd })

    return groups
  }

  if (loading || !trip?.finalized_dates || trip.finalized_dates.length === 0) return null

  const dateGroups = groupConsecutiveDates(trip.finalized_dates)
  const totalDays = trip.finalized_dates.length

  return (
    <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 border-2 border-purple-500 rounded-2xl p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          🎉 ผลสรุปวันจัดทริป
        </h2>
        {isOwner && (
          <button
            onClick={clearSummary}
            className="text-sm bg-gray-800/50 border border-gray-700 text-gray-300 px-3 py-1.5 rounded-lg hover:bg-gray-700 transition-colors"
          >
            ยกเลิกผล
          </button>
        )}
      </div>

      <div className="bg-gray-900/50 rounded-xl p-4 mb-3">
        <div className="text-sm text-gray-400 mb-3">วันที่จัดทริป (รวม {totalDays} วัน)</div>
        
        <div className="space-y-2">
          {dateGroups.map((group, idx) => {
            const start = new Date(group.start)
            const end = new Date(group.end)
            const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1

            return (
              <div key={idx} className="bg-gray-800/50 rounded-lg p-3">
                {group.start === group.end ? (
                  <div className="text-lg font-bold text-white">
                    {formatDate(group.start)}
                  </div>
                ) : (
                  <>
                    <div className="text-lg font-bold text-white">
                      {formatDate(group.start)}
                    </div>
                    <div className="text-base font-semibold text-purple-400">
                      ถึง {formatDate(group.end)}
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      {days} วัน {days - 1} คืน
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="text-xs text-gray-500">
        สรุปเมื่อ {new Date(trip.finalized_at).toLocaleString('th-TH', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })}
      </div>
    </div>
  )
}