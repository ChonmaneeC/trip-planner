'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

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
        setError('You can only select up to 12 months')
        return
      }
      setSelectedMonths([...selectedMonths, { year, month }])
    }
    setError('')
  }

  async function createTrip() {
    if (!name.trim()) {
      setError('Please enter a trip name')
      return
    }
    if (selectedMonths.length === 0) {
      setError('Please select at least 1 month')
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Please login first')

      // Create a trip and save the selected month.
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

      // Add yourself as a member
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
      setError(err.message || 'An error occurred while creating the trip. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-400 hover:text-white transition-colors">
            ← Back
          </Link>
          <h1 className="text-xl font-bold text-white">Create New Trip</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <label className="block text-sm font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Trip Name
          </label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g., Chiang Mai Trip 🏔️"
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <label className="block text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            📅 Select Months You Might Visit
          </label>

          <div className="flex items-center justify-center gap-4 mb-4">
            <button
              onClick={() => setCurrentYear(currentYear - 1)}
              className="px-3 py-1 bg-gray-800 border border-gray-700 rounded-lg text-white hover:bg-gray-750 transition-colors"
            >
              ‹
            </button>
            <span className="text-white font-semibold">Year {currentYear + 543}</span>
            <button
              onClick={() => setCurrentYear(currentYear + 1)}
              className="px-3 py-1 bg-gray-800 border border-gray-700 rounded-lg text-white hover:bg-gray-750 transition-colors"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {MONTHS_EN_SHORT.map((month, idx) => {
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
                Selected {selectedMonths.length} months:
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedMonths
                  .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
                  .map((m, idx) => (
                    <span key={idx} className="text-xs bg-green-500/20 border border-green-500/30 text-green-400 rounded-full px-3 py-1">
                      {MONTHS_EN_SHORT[m.month]} {m.year + 543}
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
            Cancel
          </Link>
          <button
            onClick={createTrip}
            disabled={loading}
            className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-500 text-white py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create Trip ✨'}
          </button>
        </div>
        {showSuccess && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 max-w-md w-full text-center animate-in">
              <div className="text-6xl mb-4">🎉</div>
                <h2 className="text-2xl font-bold text-white mb-2">Trip Created Successfully!</h2>
                <p className="text-gray-400 mb-6">
                  Your trip is ready! You can now invite friends to join.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowSuccess(false)
                      router.push(`/trips/${successTripId}`)
                    }}
                    className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-500 text-white py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity"
                  >
                    Go to Trip →
                  </button>
                </div>
              </div>
            </div>
          )}
      </main>
    </div>
  )
}