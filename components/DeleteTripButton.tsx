'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function DeleteTripButton({ tripId, tripName }: { tripId: string, tripName: string }) {
  const [showConfirm, setShowConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function deleteTrip() {
    setDeleting(true)
    try {
      const { error } = await supabase
        .from('trips')
        .delete()
        .eq('id', tripId)

      if (error) throw error

      // Refresh page to reflect changes
      router.refresh()
      setShowConfirm(false)
    } catch (err: any) {
      console.error('Delete error:', err)
      alert(err.message || 'error deleting trip')
      setDeleting(false)
    }
  }

  return (
    <>
      <button
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setShowConfirm(true)
        }}
        className="opacity-0 group-hover:opacity-100 transition-opacity bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-400 p-2 rounded-lg text-xs font-semibold"
        title="Delete Trip"
      >
        🗑️
      </button>

      {/* Confirm Modal */}
      {showConfirm && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setShowConfirm(false)
          }}
        >
          <div 
            className="bg-gray-900 border border-gray-800 rounded-2xl p-6 max-w-md w-full"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
            }}
          >
            <h2 className="text-xl font-bold text-white mb-2">Delete this trip?</h2>
            <p className="text-gray-400 mb-6">
              Are you sure you want to delete the trip "<span className="text-white font-semibold">{tripName}</span>"? 
              <br />
              <span className="text-red-400">All data will be deleted and cannot be recovered</span>
            </p>
            <div className="flex gap-3">
              <button
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setShowConfirm(false)
                }}
                disabled={deleting}
                className="flex-1 bg-gray-800 border border-gray-700 text-white py-2 rounded-xl font-semibold hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  deleteTrip()
                }}
                disabled={deleting}
                className="flex-1 bg-gradient-to-r from-red-500 to-red-600 text-white py-2 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete Trip'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}