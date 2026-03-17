'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import ExportButton from '@/components/ExportButton'
import CalendarView from '@/components/CalendarView'
import BudgetManager from '@/components/BudgetManager'
import TripPoll from '@/components/TripPoll'
import TripSummary from '@/components/TripSummary'

const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_EN_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_EN_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type Trip = {
  id: string
  name: string
  invite_code: string
  owner_id: string
  selected_months: { year: number, month: number }[]
}

type Member = {
  user_id: string
  profiles: { display_name: string } | null
}

type AvailabilityData = {
  [userId: string]: {
    [date: string]: 'available' | 'unavailable' | 'tentative' | 'morning' | 'afternoon' | 'evening' | ''
  }
}

export default function TripPage() {
  const params = useParams()
  const router = useRouter()
  const supabase = createClient()
  const tripId = params.tripId as string

  const [trip, setTrip] = useState<Trip | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [availability, setAvailability] = useState<AvailabilityData>({})
  const [selectedMonths, setSelectedMonths] = useState<{year: number, month: number}[]>([])
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [showInvite, setShowInvite] = useState(false)
  const [showInviteFriends, setShowInviteFriends] = useState(false)
  const [friends, setFriends] = useState<any[]>([])
  const [hasChanges, setHasChanges] = useState(false)

  useEffect(() => {
    loadData()
    const unsubscribe = subscribeToChanges()
    return () => { unsubscribe() }
  }, [tripId])

  async function loadData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setCurrentUser(user)

      const { data: tripData } = await supabase
        .from('trips')
        .select('*')
        .eq('id', tripId)
        .single()

      if (!tripData) { router.push('/dashboard'); return }
      setTrip(tripData)

      const { data: membersData } = await supabase
        .from('trip_members')
        .select('user_id, profiles(display_name)')
        .eq('trip_id', tripId) as any

      setMembers(membersData || [])

      const { data: availData } = await supabase
        .from('availability')
        .select('*')
        .eq('trip_id', tripId)

      const avail: AvailabilityData = {}
      availData?.forEach(a => {
        if (!avail[a.user_id]) avail[a.user_id] = {}
        avail[a.user_id][a.date] = a.status
      })
      setAvailability(avail)

      if (tripData.selected_months && Array.isArray(tripData.selected_months) && tripData.selected_months.length > 0) {
        const sorted = [...tripData.selected_months].sort((a, b) => 
          a.year !== b.year ? a.year - b.year : a.month - b.month
        )
        setSelectedMonths(sorted)
      } else {
        const now = new Date()
        setSelectedMonths([{ year: now.getFullYear(), month: now.getMonth() }])
      }

      const { data: friendsData } = await supabase
        .from('friends')
        .select('friend_id, profiles!friends_friend_id_fkey(id, display_name)')
        .eq('user_id', user.id)
        .eq('status', 'accepted')

      setFriends(friendsData || [])
      setLoading(false)
    } catch (err) {
      console.error('Load error:', err)
      setLoading(false)
    }
  }

  function subscribeToChanges() {
    const channel = supabase
      .channel(`trip-${tripId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'availability',
        filter: `trip_id=eq.${tripId}`,
      }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const newData = payload.new as any
          setAvailability(prev => ({
            ...prev,
            [newData.user_id]: {
              ...prev[newData.user_id],
              [newData.date]: newData.status
            }
          }))
        } else if (payload.eventType === 'DELETE') {
          const oldData = payload.old as any
          setAvailability(prev => {
            const updated = { ...prev }
            if (updated[oldData.user_id]) {
              delete updated[oldData.user_id][oldData.date]
            }
            return updated
          })
        }
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'trip_members',
        filter: `trip_id=eq.${tripId}`,
      }, () => {
        loadData()
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }

  async function updateStatus(date: string, status: string) {
    if (!currentUser) return

    try {
      setHasChanges(true)
      
      setAvailability(prev => ({
        ...prev,
        [currentUser.id]: {
          ...prev[currentUser.id],
          [date]: status as any
        }
      }))

      if (!status || status === '') {
        const { error } = await supabase
          .from('availability')
          .delete()
          .eq('trip_id', tripId)
          .eq('user_id', currentUser.id)
          .eq('date', date)

        if (error) {
          console.error('Delete error:', error)
          loadData()
        }
      } else {
        const { error } = await supabase
          .from('availability')
          .upsert({
            trip_id: tripId,
            user_id: currentUser.id,
            date,
            status,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'trip_id,user_id,date'
          })

        if (error) {
          console.error('Update error:', error)
          loadData()
        }
      }
    } catch (err) {
      console.error('Update error:', err)
      loadData()
    }
  }

  async function saveChanges() {
    setHasChanges(false)
    showToast('Changes have been saved. ✓')
    
    setTimeout(() => {
      router.push('/dashboard')
    }, 1500)
  }

  async function inviteFriend(friendId: string) {
    try {
      const { data: existingMember } = await supabase
        .from('trip_members')
        .select('*')
        .eq('trip_id', tripId)
        .eq('user_id', friendId)
        .maybeSingle()

      if (existingMember) {
        alert('This person is already a member.')
        return
      }

      await supabase
        .from('notifications')
        .insert({
          user_id: friendId,
          trip_id: tripId,
          type: 'trip_invite',
          message: `You have been invited to join the trip "${trip?.name}"`
        })

      alert('Invite sent!')
      setShowInviteFriends(false)
    } catch (err: any) {
      console.error('Invite error:', err)
      alert(err.message || 'An error occurred while sending the invite')
    }
  }

  function copyInviteLink() {
    const link = `${window.location.origin}/join/${trip?.invite_code}`
    navigator.clipboard.writeText(link)
    showToast('Invite link copied! 📋')
  }

  function showToast(msg: string) {
    const toast = document.getElementById('toast')
    if (toast) {
      toast.textContent = msg
      toast.classList.add('show')
      setTimeout(() => toast.classList.remove('show'), 2500)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    )
  }

  if (!trip) return null

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <Link href="/dashboard" className="text-gray-400 hover:text-white">
                ← กลับ
              </Link>
              <h1 className="text-xl font-bold text-white">{trip.name}</h1>
            </div>
            <div className="flex items-center gap-3">
              <ExportButton data={{ 
                tripName: trip.name, 
                members, 
                availability, 
                selectedMonths 
              }} />
              {hasChanges && (
                <button
                  onClick={saveChanges}
                  className="bg-green-500 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-green-600 transition-colors"
                >
                  💾 Save Changes
                </button>
              )}
              <button
                onClick={() => setShowInvite(!showInvite)}
                className="bg-blue-500/20 border border-blue-500/30 text-blue-400 px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-500/30 transition-colors"
              >
                📋 Invite Friends
              </button>
            </div>
          </div>

          {showInvite && (
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-4">
              <p className="text-sm text-gray-400 mb-3">Select an invitation method:</p>

              <div className="flex gap-3 mb-3">
                <button
                  onClick={() => setShowInviteFriends(true)}
                  className="flex-1 bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-green-600 transition-colors"
                >
                  👥 Invite from Friend List
                </button>
              </div>

              <div className="border-t border-gray-700 pt-3">
                <p className="text-xs text-gray-500 mb-2">Or share the link:</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={`${window.location.origin}/join/${trip.invite_code}`}
                    readOnly
                    className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                  <button
                    onClick={copyInviteLink}
                    className="bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-600 transition-colors"
                  >
                    Copy
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex gap-2 mb-4 flex-wrap">
          <span className="text-xs bg-gray-900 border border-gray-800 rounded-full px-3 py-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500"></span> Available
          </span>
          <span className="text-xs bg-gray-900 border border-gray-800 rounded-full px-3 py-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500"></span> Not Available
          </span>
          <span className="text-xs bg-gray-900 border border-gray-800 rounded-full px-3 py-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-yellow-500"></span> Maybe
          </span>
          <span className="text-xs bg-gray-900 border border-gray-800 rounded-full px-3 py-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-orange-500"></span> Available Mornings
          </span>
          <span className="text-xs bg-gray-900 border border-gray-800 rounded-full px-3 py-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-purple-500"></span> Available Afternoon
          </span>
          <span className="text-xs bg-gray-900 border border-gray-800 rounded-full px-3 py-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-indigo-500"></span> Available Evening
          </span>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-4">
          <div className="text-sm font-semibold text-gray-400 mb-2">Members ({members.length} people)</div>
          <div className="flex gap-2 flex-wrap">
            {members.map(m => (
              <div key={m.user_id} className="bg-gray-800 border border-gray-700 rounded-full px-3 py-1 text-sm text-white">
                {m.profiles?.display_name || 'Unknown'}
              </div>
            ))}
          </div>
        </div>

        {selectedMonths.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <div className="text-4xl mb-2">📅</div>
            <p>No months selected</p>
          </div>
        ) : (
          selectedMonths.map(ym => (
            <MonthBlock
              key={`${ym.year}-${ym.month}`}
              year={ym.year}
              month={ym.month}
              members={members}
              availability={availability}
              currentUserId={currentUser?.id}
              onUpdate={updateStatus}
            />
          ))
        )}

        {selectedMonths.length > 0 && (
          <CalendarView 
            members={members}
            availability={availability}
            selectedMonths={selectedMonths}
          />
        )}
        <TripPoll 
          tripId={tripId}
          currentUserId={currentUser?.id}
          isOwner={trip.owner_id === currentUser?.id}
          members={members}
          availability={availability}
          selectedMonths={selectedMonths}
        />

        <TripSummary 
          tripId={tripId}
          isOwner={trip.owner_id === currentUser?.id}
        />

        <BudgetManager 
          tripId={tripId}
          currentUserId={currentUser?.id}
          members={members}
          tripName={trip.name}
        />
      </main>

      {showInviteFriends && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setShowInviteFriends(false)}>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-white mb-4">Invite Friends</h2>
            
            {friends.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <div className="text-4xl mb-2">👥</div>
                <p className="mb-4">You don't have any friends yet</p>
                <Link
                  href="/friends"
                  className="inline-block bg-blue-500 text-white px-4 py-2 rounded-xl font-semibold hover:bg-blue-600 transition-colors"
                >
                  Invite Friends
                </Link>
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {friends.map((friend: any) => (
                  <div key={friend.friend_id} className="bg-gray-800 border border-gray-700 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
                        {friend.profiles?.display_name?.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-white">{friend.profiles?.display_name}</span>
                    </div>
                    <button
                      onClick={() => inviteFriend(friend.profiles?.id)}
                      className="bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-green-600 transition-colors"
                    >
                      Invite
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setShowInviteFriends(false)}
                className="bg-gray-800 border border-gray-700 text-white px-4 py-2 rounded-xl font-semibold hover:bg-gray-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div id="toast" className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900 border border-gray-700 rounded-xl px-6 py-3 text-white font-semibold shadow-lg transition-all duration-300 opacity-0 translate-y-10" style={{ zIndex: 9999 }}>
        <style>{`
          #toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
        `}</style>
      </div>
    </div>
  )
}

function MonthBlock({ year, month, members, availability, currentUserId, onUpdate }: any) {
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1)

  const dayScores: { [day: number]: number } = {}
  days.forEach(d => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    let score = 0
    members.forEach((member: Member) => {
      const status = availability[member.user_id]?.[dateStr] || ''
      if (status === 'available') score += 1
      else if (status === 'afternoon' || status === 'tentative' || status === 'morning' || status === 'evening') score += 0.5
    })
    dayScores[d] = members.length > 0 ? (score / members.length) : 0
  })

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden mb-4">
      <div className="bg-gray-800 border-b border-gray-700 px-4 py-3">
        <h3 className="font-bold text-white">{MONTHS_EN_LONG[month]} {year + 543}</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left px-4 py-3 text-gray-400 text-xs uppercase font-semibold sticky left-0 bg-gray-900 z-10 min-w-[120px]">
                ชื่อ
              </th>
              {days.map(d => {
                const dow = new Date(year, month, d).getDay()
                const score = dayScores[d]
                const isWeekend = dow === 0 || dow === 6
                const isBestDay = score >= 0.8 && members.length > 0
                
                return (
                  <th 
                    key={d} 
                    className={`text-center px-2 py-3 border-l border-gray-800 min-w-[70px] ${
                      isWeekend ? 'bg-gray-800/30' : ''
                    } ${isBestDay ? 'bg-green-500/10' : ''}`}
                  >
                    <div className="text-white font-bold">{d}</div>
                    <div className="text-xs text-gray-500">{DAYS_EN_SHORT[dow]}</div>
                    {members.length > 0 && (
                      <div className="mt-1 h-1 bg-gray-800 rounded-full overflow-hidden mx-auto" style={{ width: '80%' }}>
                        <div 
                          className={`h-full transition-all ${
                            score >= 0.8 ? 'bg-green-500' : 
                            score >= 0.5 ? 'bg-yellow-500' : 
                            score > 0 ? 'bg-red-500' : 'bg-transparent'
                          }`}
                          style={{ width: `${score * 100}%` }}
                        />
                      </div>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {members.map((member: Member) => (
              <tr key={member.user_id} className="border-b border-gray-800 last:border-b-0 hover:bg-gray-800/30">
                <td className="px-4 py-3 font-semibold text-white sticky left-0 bg-gray-900 z-10">
                  {member.profiles?.display_name || 'Unknown'}
                </td>
                {days.map(d => {
                  const dow = new Date(year, month, d).getDay()
                  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
                  const status = availability[member.user_id]?.[dateStr] || ''
                  const isMe = member.user_id === currentUserId
                  const isWeekend = dow === 0 || dow === 6
                  const isBestDay = dayScores[d] >= 0.8 && members.length > 0

                  return (
                    <td 
                      key={d} 
                      className={`text-center px-1 py-2 border-l border-gray-800 ${
                        isWeekend ? 'bg-gray-800/20' : ''
                      } ${isBestDay ? 'bg-green-500/5' : ''}`}
                    >
                      {isMe ? (
                        <select
                          value={status}
                          onChange={e => onUpdate(dateStr, e.target.value)}
                          className={`w-full px-2 py-1 rounded-lg text-xs font-semibold border-2 outline-none cursor-pointer transition-colors ${
                            status === 'available' ? 'bg-green-500/20 border-green-500 text-green-400' :
                            status === 'unavailable' ? 'bg-red-500/20 border-red-500 text-red-400' :
                            status === 'tentative' ? 'bg-yellow-500/20 border-yellow-500 text-yellow-400' :
                            status === 'morning' ? 'bg-orange-500/20 border-orange-500 text-orange-400' :
                            status === 'afternoon' ? 'bg-purple-500/20 border-purple-500 text-purple-400' :
                            status === 'evening' ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400' :
                            'bg-gray-800 border-gray-700 text-gray-500'
                          }`}
                        >
                          <option value="">—</option>
                          <option value="available">Available</option>
                          <option value="unavailable">Not Available</option>
                          <option value="tentative">Maybe</option>
                          <option value="morning">Available Mornings</option>
                          <option value="afternoon">Available Afternoon</option>
                          <option value="evening">Available Evening</option>
                        </select>
                      ) : (
                        <div className={`px-2 py-1 rounded-lg text-xs font-semibold ${
                          status === 'available' ? 'bg-green-500/20 text-green-400' :
                          status === 'unavailable' ? 'bg-red-500/20 text-red-400' :
                          status === 'tentative' ? 'bg-yellow-500/20 text-yellow-400' :
                          status === 'morning' ? 'bg-orange-500/20 text-orange-400' :
                          status === 'afternoon' ? 'bg-purple-500/20 text-purple-400' :
                          status === 'evening' ? 'bg-indigo-500/20 text-indigo-400' :
                          'text-gray-600'
                        }`}>
                          {status === 'available' ? '✓' :
                           status === 'unavailable' ? '✗' :
                           status === 'tentative' ? '?' :
                           status === 'morning' ? '🌅' :
                           status === 'afternoon' ? '☀️' :
                           status === 'evening' ? '🌆' : '—'}
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}