'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

const MONTHS_TH = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.']

export default function NewTripPage() {
  const [name, setName] = useState('')
  const [selectedMonths, setSelectedMonths] = useState<{year: number, month: number}[]>([])
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const supabase = createClient()

  const [showSuccess, setShowSuccess] = useState(false)
    const [successTripId, setSuccessTripId] = useState('')

  function toggleMonth(year: number, month: number) {
    const exists = selectedMonths.find(m => m.year === year && m.month === month)
    if (exists) {
      setSelectedMonths(selectedMonths.filter(m => !(m.year === year && m.month === month)))
    } else {
      if (selectedMonths.length >= 12) {
        setError('เลือกได้สูงสุด 12 เดือน')
        return
      }
      setSelectedMonths([...selectedMonths, { year, month }])
    }
    setError('')
  }

  async function createTrip() {
    if (!name.trim()) {
      setError('ใส่ชื่อทริปด้วยนะ')
      return
    }
    if (selectedMonths.length === 0) {
      setError('เลือกอย่างน้อย 1 เดือน')
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('กรุณา login ก่อน')

      // สร้างทริป พร้อมบันทึกเดือนที่เลือก
      const { data: trip, error: tripError } = await supabase
        .from('trips')
        .insert({ 
          name: name.trim(), 
          owner_id: user.id,
          selected_months: selectedMonths
        })
        .select()
        .single()

      if (tripError) {
        console.error('Trip error:', tripError)
        throw tripError
      }

      console.log('Created trip:', trip)
      console.log('Selected months saved:', trip.selected_months)

      // เพิ่มตัวเองเป็นสมาชิก
      const { error: memberError } = await supabase
        .from('trip_members')
        .insert({ trip_id: trip.id, user_id: user.id })

      if (memberError) {
        console.error('Member error:', memberError)
        throw memberError
      }

      setSuccessTripId(trip.id)
      setShowSuccess(true)
      setLoading(false)
    } catch (err: any) {
      console.error('Create trip error:', err)
      setError(err.message || 'เกิดข้อผิดพลาด')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-400 hover:text-white transition-colors">
            ← กลับ
          </Link>
          <h1 className="text-xl font-bold text-white">สร้างทริปใหม่</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <label className="block text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2">
            ชื่อทริป
          </label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="เช่น ทริปเชียงใหม่ 🏔️"
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <label className="block text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            📅 เลือกเดือนที่อาจไปเที่ยว
          </label>

          <div className="flex items-center justify-center gap-4 mb-4">
            <button
              onClick={() => setCurrentYear(currentYear - 1)}
              className="px-3 py-1 bg-gray-800 border border-gray-700 rounded-lg text-white hover:bg-gray-750 transition-colors"
            >
              ‹
            </button>
            <span className="text-white font-semibold">พ.ศ. {currentYear + 543}</span>
            <button
              onClick={() => setCurrentYear(currentYear + 1)}
              className="px-3 py-1 bg-gray-800 border border-gray-700 rounded-lg text-white hover:bg-gray-750 transition-colors"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {MONTHS_TH.map((month, idx) => {
              const isSelected = selectedMonths.some(m => m.year === currentYear && m.month === idx)
              return (
                <button
                  key={idx}
                  onClick={() => toggleMonth(currentYear, idx)}
                  className={`py-2 px-3 rounded-lg font-semibold text-sm transition-all ${
                    isSelected
                      ? 'bg-green-500/20 border-2 border-green-500 text-green-400'
                      : 'bg-gray-800 border border-gray-700 text-gray-400 hover:border-gray-600'
                  }`}
                >
                  {month}
                </button>
              )
            })}
          </div>

          {selectedMonths.length > 0 && (
            <div className="mt-4 p-3 bg-gray-800 border border-gray-700 rounded-lg">
              <div className="text-sm font-semibold text-gray-400 mb-2">
                เลือกแล้ว {selectedMonths.length} เดือน:
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedMonths
                  .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
                  .map((m, idx) => (
                    <span key={idx} className="text-xs bg-green-500/20 border border-green-500/30 text-green-400 rounded-full px-3 py-1">
                      {MONTHS_TH[m.month]} {m.year + 543}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm mb-6">
            {error}
          </div>
        )}

        <div className="flex gap-3">
          <Link
            href="/dashboard"
            className="flex-1 bg-gray-800 border border-gray-700 text-white py-3 rounded-xl font-semibold hover:bg-gray-750 transition-colors text-center"
          >
            ยกเลิก
          </Link>
          <button
            onClick={createTrip}
            disabled={loading}
            className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-500 text-white py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {loading ? 'กำลังสร้าง...' : 'สร้างทริป ✨'}
          </button>
        </div>
        {showSuccess && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 max-w-md w-full text-center animate-in">
              <div className="text-6xl mb-4">🎉</div>
                <h2 className="text-2xl font-bold text-white mb-2">สร้างทริปสำเร็จ!</h2>
                <p className="text-gray-400 mb-6">
                  ทริปของคุณพร้อมแล้ว คุณสามารถเชิญเพื่อนเข้าร่วมได้เลย
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowSuccess(false)
                      router.push(`/trips/${successTripId}`)
                    }}
                    className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-500 text-white py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity"
                  >
                    ไปที่ทริป →
                  </button>
                </div>
              </div>
            </div>
          )}
      </main>
    </div>
  )
}