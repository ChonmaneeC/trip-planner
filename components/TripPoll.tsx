'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December']

type TripPollProps = {
  tripId: string
  currentUserId: string
  isOwner: boolean
  members: any[]
  availability: any
  selectedMonths: { year: number, month: number }[]
}

type Issue = { date: string, member: string, status: string }

export default function TripPoll({ tripId, currentUserId, isOwner, members, availability, selectedMonths }: TripPollProps) {
  const [poll, setPoll] = useState<any>(null)
  const [votes, setVotes] = useState<any[]>([])
  const [myVotes, setMyVotes] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreatePoll, setShowCreatePoll] = useState(false)
  const [tripDuration, setTripDuration] = useState(3)
  const [selectedDatesForFinalize, setSelectedDatesForFinalize] = useState<string[]>([])
  const [showFinalizeModal, setShowFinalizeModal] = useState(false)
  const [finalizing, setFinalizing] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    loadPoll()
    const channel = subscribeToPoll()
    return () => { supabase.removeChannel(channel) }
  }, [tripId])

  async function loadPoll() {
    try {
      const { data: pollData } = await supabase
        .from('trip_polls')
        .select('*')
        .eq('trip_id', tripId)
        .maybeSingle()

      setPoll(pollData)

      if (pollData) {
        const { data: votesData } = await supabase
          .from('poll_votes')
          .select('*, profiles(display_name)')
          .eq('trip_id', tripId)

        setVotes(votesData || [])
        const myVotesData = votesData?.filter(v => v.user_id === currentUserId).map(v => v.voted_date) || []
        setMyVotes(myVotesData)
      }

      setLoading(false)
    } catch (err) {
      console.error('Load poll error:', err)
      setLoading(false)
    }
  }

  function subscribeToPoll() {
    return supabase
      .channel(`poll-${tripId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'poll_votes',
        filter: `trip_id=eq.${tripId}`,
      }, () => { loadPoll() })
      .subscribe()
  }

  function findConsecutiveDates() {
    const allDates: Array<{ date: string, score: number }> = []
    
    selectedMonths.forEach(({ year, month }) => {
      const daysInMonth = new Date(year, month + 1, 0).getDate()
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
        let availableCount = 0
        
        members.forEach(member => {
          const status = availability[member.user_id]?.[dateStr] || ''
          if (status === 'available') availableCount += 1
          else if (status === 'afternoon' || status === 'tentative' || status === 'morning' || status === 'evening') availableCount += 0.5
        })
        
        const score = members.length > 0 ? (availableCount / members.length) : 0
        allDates.push({ date: dateStr, score })
      }
    })

    const consecutiveSets: string[] = []
    allDates.sort((a, b) => a.date.localeCompare(b.date))

    for (let i = 0; i <= allDates.length - tripDuration; i++) {
      const set = allDates.slice(i, i + tripDuration)
      
      let isConsecutive = true
      for (let j = 1; j < set.length; j++) {
        const date1 = new Date(set[j - 1].date)
        const date2 = new Date(set[j].date)
        const diffDays = (date2.getTime() - date1.getTime()) / (1000 * 60 * 60 * 24)
        if (diffDays !== 1) {
          isConsecutive = false
          break
        }
      }

      if (isConsecutive) {
        const avgScore = set.reduce((sum, d) => sum + d.score, 0) / set.length
        if (avgScore >= 0.5) {
          consecutiveSets.push(set[0].date)
        }
      }
    }

    return consecutiveSets
  }

  function checkAvailabilityForDateRange(startDate: string, duration: number): Issue[] {
    const issues: Issue[] = []
    
    for (let i = 0; i < duration; i++) {
      const d = new Date(startDate)
      d.setDate(d.getDate() + i)
      const dateStr = d.toISOString().split('T')[0]
      
      members.forEach(member => {
        const status = availability[member.user_id]?.[dateStr] || ''
        const name = member.profiles?.display_name || 'Unknown'
        
        if (status === 'unavailable' || !status) {
          issues.push({ date: dateStr, member: name, status: 'unavailable' })
        } else if (status === 'tentative') {
          issues.push({ date: dateStr, member: name, status: 'tentative' })
        }
      })
    }
    
    return issues
  }

  async function createPoll() {
    const consecutiveSets = findConsecutiveDates()
    
    if (consecutiveSets.length === 0) {
      alert('No suitable consecutive dates found. Please change the number of days.')
      return
    }

    try {
      const { error } = await supabase
        .from('trip_polls')
        .upsert({
          trip_id: tripId,
          poll_dates: consecutiveSets.slice(0, 10),
          trip_duration: tripDuration
        }, {
          onConflict: 'trip_id'
        })

      if (error) throw error
      setShowCreatePoll(false)
      loadPoll()
    } catch (err: any) {
      console.error('Create poll error:', err)
      alert(err.message || 'An error occurred while creating the poll')
    }
  }

  function openFinalizeModal() {
    // Select all the highest-scoring options as the default
    const pollDates = poll?.poll_dates || []
    const voteCount: { [date: string]: number } = {}
    votes.forEach(vote => {
      voteCount[vote.voted_date] = (voteCount[vote.voted_date] || 0) + 1
    })
    
    const maxVotes = Math.max(...pollDates.map((d: string) => voteCount[d] || 0), 0)
    const topDates = pollDates.filter((d: string) => voteCount[d] === maxVotes)
    
    // Convert to an array of all dates.
    const duration = poll?.trip_duration || 1
    const allDates: string[] = []
    topDates.forEach((startDate: string) => {
      for (let i = 0; i < duration; i++) {
        const d = new Date(startDate)
        d.setDate(d.getDate() + i)
        const dateStr = d.toISOString().split('T')[0]
        if (!allDates.includes(dateStr)) {
          allDates.push(dateStr)
        }
      }
    })
    
    setSelectedDatesForFinalize(allDates.sort())
    setShowFinalizeModal(true)
  }

  async function finalizeTrip() {
    if (selectedDatesForFinalize.length === 0) {
      alert('Please select at least 1 day to finalize the trip.')
      return
    }

    setFinalizing(true)
    try {
      const { error } = await supabase
        .from('trips')
        .update({
          finalized_dates: selectedDatesForFinalize,
          finalized_at: new Date().toISOString()
        })
        .eq('id', tripId)

      if (error) throw error

      alert('Trip finalized successfully! 🎉')
      window.location.reload()
    } catch (err: any) {
      console.error('Finalize error:', err)
      alert(err.message || 'An error occurred while finalizing the trip')
      setFinalizing(false)
    }
  }

  async function vote(startDate: string) {
    try {
      const firstDate = startDate
      const alreadyVoted = myVotes.includes(firstDate)

      if (alreadyVoted) {
        const { error } = await supabase
          .from('poll_votes')
          .delete()
          .eq('trip_id', tripId)
          .eq('user_id', currentUserId)
          .eq('voted_date', firstDate)

        if (error) throw error
      } else {
        const { error } = await supabase
          .from('poll_votes')
          .insert({
            trip_id: tripId,
            user_id: currentUserId,
            voted_date: firstDate
          })

        if (error) throw error
      }

      loadPoll()
    } catch (err: any) {
      console.error('Vote error:', err)
      alert(err.message || 'An error occurred while submitting your vote')
    }
  }

  async function deletePoll() {
    if (!confirm('Delete this poll?')) return

    try {
      const { error } = await supabase
        .from('trip_polls')
        .delete()
        .eq('trip_id', tripId)

      if (error) throw error
      loadPoll()
    } catch (err: any) {
      console.error('Delete poll error:', err)
      alert(err.message || 'An error occurred while deleting the poll')
    }
  }

  function formatDate(dateStr: string) {
    const [y, m, d] = dateStr.split('-')
    return `${parseInt(d)} ${MONTHS_EN[parseInt(m) - 1]}`
  }

  function formatDateRange(startDate: string, duration: number) {
    const dates: string[] = []
    for (let i = 0; i < duration; i++) {
      const d = new Date(startDate)
      d.setDate(d.getDate() + i)
      dates.push(formatDate(d.toISOString().split('T')[0]))
    }
    return `${dates[0]} - ${dates[dates.length - 1]}`
  }

  function toggleDateForFinalize(startDate: string, duration: number) {
    const dates: string[] = []
    for (let i = 0; i < duration; i++) {
      const d = new Date(startDate)
      d.setDate(d.getDate() + i)
      dates.push(d.toISOString().split('T')[0])
    }

    const allSelected = dates.every(d => selectedDatesForFinalize.includes(d))
    
    if (allSelected) {
      // deselect all
      setSelectedDatesForFinalize(prev => prev.filter(d => !dates.includes(d)))
    } else {
      // select all
      setSelectedDatesForFinalize(prev => {
        const newDates = [...prev]
        dates.forEach(d => {
          if (!newDates.includes(d)) newDates.push(d)
        })
        return newDates.sort()
      })
    }
  }

  const voteCount: { [date: string]: number } = {}
  const votersByDate: { [date: string]: string[] } = {}
  votes.forEach(vote => {
    const date = vote.voted_date
    voteCount[date] = (voteCount[date] || 0) + 1
    if (!votersByDate[date]) votersByDate[date] = []
    votersByDate[date].push(vote.profiles?.display_name || 'Unknown')
  })

  const pollDates = poll?.poll_dates || []
  const sortedPollDates = [...pollDates].sort((a, b) => 
    (voteCount[b] || 0) - (voteCount[a] || 0)
  )
  const maxVotes = Math.max(...pollDates.map((d: string) => voteCount[d] || 0), 0)
  const duration = poll?.trip_duration || 1

  const allMembersVoted = new Set(votes.map(v => v.user_id)).size >= members.length
  const topVotedDates = sortedPollDates.filter((d: string) => voteCount[d] === maxVotes)

  const issuesPerOption: { [date: string]: Issue[] } = {}
  topVotedDates.forEach(date => {
    issuesPerOption[date] = checkAvailabilityForDateRange(date, duration)
  })

  const hasAnyIssues = Object.values(issuesPerOption).some(issues => issues.length > 0)

  if (loading) return null

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-white">🗳️ Vote for the trip date</h2>
        {isOwner && (
          <div className="flex gap-2">
            {poll && allMembersVoted && (
              <button
                onClick={openFinalizeModal}
                className="text-sm bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-2 rounded-lg font-semibold hover:opacity-90 transition-opacity"
              >
                ✓ Finalize Results
              </button>
            )}
            {poll && (
              <button
                onClick={deletePoll}
                className="text-sm bg-red-500/20 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-lg hover:bg-red-500/30 transition-colors"
              >
                Delete Poll
              </button>
            )}
            <button
              onClick={() => setShowCreatePoll(!showCreatePoll)}
              className="text-sm bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-4 py-2 rounded-lg font-semibold hover:opacity-90 transition-opacity"
            >
              {poll ? 'Edit Poll' : '+ Create Poll'}
            </button>
          </div>
        )}
      </div>

      {showCreatePoll && isOwner && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 mb-4">
          <h3 className="text-sm font-semibold text-white mb-3">Set up a poll</h3>
          
          <div className="mb-4">
            <label className="block text-xs text-gray-400 mb-2">Number of days you want to go</label>
            <input
              type="number"
              min="1"
              max="10"
              value={tripDuration}
              onChange={e => setTripDuration(parseInt(e.target.value) || 1)}
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white"
            />
            <div className="text-xs text-gray-500 mt-1">
              The system will automatically find the most suitable consecutive days based on members' availability.
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowCreatePoll(false)}
              className="flex-1 bg-gray-700 text-white py-2 rounded-lg hover:bg-gray-600 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={createPoll}
              className="flex-1 bg-green-500 text-white py-2 rounded-lg font-semibold hover:bg-green-600 transition-colors"
            >
              {poll ? 'Update Poll' : 'Create Poll'}
            </button>
          </div>
        </div>
      )}

      {poll && pollDates.length > 0 ? (
        <div>
          <div className="text-sm text-gray-400 mb-3">
            Trip {duration} days • Can vote for more than one option • {new Set(votes.map(v => v.user_id)).size} / {members.length} people have voted
          </div>

          {allMembersVoted && hasAnyIssues && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-4">
              <div className="text-sm font-semibold text-red-400 mb-2">
                ⚠️ The voting results were inconclusive due to availability issues
              </div>
              {topVotedDates.map(date => {
                const issues = issuesPerOption[date]
                if (issues.length === 0) return null
                
                return (
                  <div key={date} className="mb-3 last:mb-0">
                    <div className="text-xs font-semibold text-white mb-1">
                      {formatDateRange(date, duration)}:
                    </div>
                    <div className="text-xs text-gray-300 space-y-1 ml-2">
                      {issues.map((issue, i) => (
                        <div key={i}>
                          • Date {formatDate(issue.date)}: {issue.member} {issue.status}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
              <div className="text-xs text-gray-400 mt-3 pt-2 border-t border-red-500/20">
                You can finalize the results, but it's recommended to resolve availability issues first.
              </div>
            </div>
          )}

          <div className="space-y-3">
            {sortedPollDates.map((startDate: string) => {
              const votes = voteCount[startDate] || 0
              const voters = votersByDate[startDate] || []
              const percentage = members.length > 0 ? (votes / members.length) * 100 : 0
              const isWinning = votes === maxVotes && votes > 0
              const iVoted = myVotes.includes(startDate)
              const issues = checkAvailabilityForDateRange(startDate, duration)
              const hasIssue = issues.length > 0

              return (
                <div
                  key={startDate}
                  className={`bg-gray-800 border rounded-xl p-4 transition-all ${
                    isWinning 
                      ? hasIssue
                        ? 'border-red-500 ring-2 ring-red-500/20'
                        : 'border-green-500 ring-2 ring-green-500/20'
                      : 'border-gray-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className={`text-lg font-bold ${
                        isWinning 
                          ? hasIssue ? 'text-red-400' : 'text-green-400'
                          : 'text-white'
                      }`}>
                        {formatDateRange(startDate, duration)}
                        {isWinning && votes > 0 && (hasIssue ? ' ⚠️' : ' 🏆')}
                      </div>
                      <div className="text-sm text-gray-400">
                        {votes} / {members.length} people ({Math.round(percentage)}%)
                      </div>
                    </div>
                    <button
                      onClick={() => vote(startDate)}
                      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                        iVoted
                          ? 'bg-blue-500 text-white hover:bg-blue-600'
                          : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                      }`}
                    >
                      {iVoted ? '✓ Voted' : 'Vote'}
                    </button>
                  </div>

                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden mb-2">
                    <div 
                      className={`h-full transition-all ${
                        isWinning 
                          ? hasIssue
                            ? 'bg-gradient-to-r from-red-500 to-red-600'
                            : 'bg-gradient-to-r from-green-500 to-emerald-500'
                          : 'bg-blue-500'
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>

                  {voters.length > 0 && (
                    <div className="text-xs text-gray-500">
                      Voted by: {voters.join(', ')}
                    </div>
                  )}

                  {hasIssue && (
                    <div className="text-xs text-red-300 bg-red-500/10 rounded px-2 py-1 mt-2">
                      There are people unavailable/did not respond during this period
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="text-center py-12 text-gray-400">
          <div className="text-6xl mb-4">🗳️</div>
          <p className="mb-2">No poll available</p>
          {isOwner && (
            <p className="text-sm">Click the "Create Poll" button to let everyone vote on trip dates</p>
          )}
        </div>
      )}

      {/* Finalize Modal */}
      {showFinalizeModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setShowFinalizeModal(false)}>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-white mb-4">Select Dates for the Trip</h2>
            <p className="text-sm text-gray-400 mb-4">
              Select/cancel dates you want (you can select multiple ranges)
            </p>

            <div className="space-y-3 mb-6">
              {sortedPollDates.map((startDate: string) => {
                const votes = voteCount[startDate] || 0
                const duration = poll?.trip_duration || 1
                
                // Check if this range is fully selected
                const dates: string[] = []
                for (let i = 0; i < duration; i++) {
                  const d = new Date(startDate)
                  d.setDate(d.getDate() + i)
                  dates.push(d.toISOString().split('T')[0])
                }
                const allSelected = dates.every(d => selectedDatesForFinalize.includes(d))

                return (
                  <button
                    key={startDate}
                    onClick={() => toggleDateForFinalize(startDate, duration)}
                    className={`w-full text-left bg-gray-800 border rounded-xl p-4 transition-all ${
                      allSelected 
                        ? 'border-purple-500 ring-2 ring-purple-500/20' 
                        : 'border-gray-700 hover:border-gray-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-base font-bold text-white mb-1">
                          {formatDateRange(startDate, duration)}
                        </div>
                        <div className="text-xs text-gray-400">
                          {votes} Voters
                        </div>
                      </div>
                      <div className={`text-2xl ${allSelected ? 'text-purple-400' : 'text-gray-600'}`}>
                        {allSelected ? '✓' : '○'}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="bg-gray-800 rounded-xl p-3 mb-4">
              <div className="text-sm text-gray-400 mb-1">Number of Selected Days:</div>
              <div className="text-xl font-bold text-purple-400">
                {selectedDatesForFinalize.length} days
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowFinalizeModal(false)
                  setSelectedDatesForFinalize([])
                }}
                className="flex-1 bg-gray-800 border border-gray-700 text-white py-3 rounded-xl font-semibold hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={finalizeTrip}
                disabled={finalizing || selectedDatesForFinalize.length === 0}
                className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 text-white py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {finalizing ? 'Finalizing...' : `✓ Finalize (${selectedDatesForFinalize.length} days)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}