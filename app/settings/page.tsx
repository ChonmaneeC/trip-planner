'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function SettingsPage() {
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [displayName, setDisplayName] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    loadProfile()
  }, [])

  async function loadProfile() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setCurrentUser(user)

      const { data: profile } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', user.id)
        .single()

      if (profile) {
        setDisplayName(profile.display_name || '')
      }

      setLoading(false)
    } catch (err) {
      console.error('Load error:', err)
      setLoading(false)
    }
  }

  async function updateDisplayName() {
    if (!displayName.trim()) {
      setError('กรุณาใส่ชื่อ')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ display_name: displayName.trim() })
        .eq('id', currentUser.id)

      if (error) throw error

      setSuccess('บันทึกชื่อใหม่แล้ว ✓')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      console.error('Update error:', err)
      setError(err.message || 'เกิดข้อผิดพลาด')
    } finally {
      setSaving(false)
    }
  }

  async function changePassword() {
    setError('')
    setSuccess('')

    if (!newPassword || newPassword.length < 6) {
      setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัว')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('รหัสผ่านไม่ตรงกัน')
      return
    }

    setChangingPassword(true)

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      })

      if (error) throw error

      setSuccess('เปลี่ยนรหัสผ่านแล้ว ✓')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      console.error('Change password error:', err)
      setError(err.message || 'เกิดข้อผิดพลาด')
    } finally {
      setChangingPassword(false)
    }
  }

  async function deleteAccount() {
    if (deleteConfirmText !== 'deleteAccount') {
        setError('กรุณาพิมพ์ "deleteAccount" เพื่อยืนยัน')
        return
    }

    try {
        // ทำเครื่องหมายว่าลบ (Soft Delete)
        const { error: deleteError } = await supabase
        .from('profiles')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', currentUser.id)

        if (deleteError) throw deleteError

        // Logout
        await supabase.auth.signOut()
        router.push('/login')
    } catch (err: any) {
        console.error('Delete account error:', err)
        setError(err.message || 'เกิดข้อผิดพลาด')
    }
}

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-white">กำลังโหลด...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-400 hover:text-white transition-colors">
            ← กลับ
          </Link>
          <h1 className="text-xl font-bold text-white">ตั้งค่าบัญชี</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Success/Error Messages */}
        {success && (
          <div className="bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-3 text-green-400 text-sm mb-6">
            {success}
          </div>
        )}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm mb-6">
            {error}
          </div>
        )}

        {/* แก้ไขชื่อ */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <h2 className="text-lg font-bold text-white mb-4">ข้อมูลส่วนตัว</h2>
          
          <div className="mb-4">
            <label className="block text-sm font-semibold text-gray-400 mb-2">Email</label>
            <input
              type="text"
              value={currentUser?.email || ''}
              disabled
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-gray-500 cursor-not-allowed"
            />
            <p className="text-xs text-gray-500 mt-1">ไม่สามารถเปลี่ยน email ได้</p>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-semibold text-gray-400 mb-2">ชื่อที่ใช้แสดง</label>
            <input
              type="text"
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              placeholder="เช่น โอ, มิน, เบส"
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <button
            onClick={updateDisplayName}
            disabled={saving}
            className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-6 py-2 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {saving ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
          </button>
        </div>

        {/* เปลี่ยนรหัสผ่าน */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <h2 className="text-lg font-bold text-white mb-4">เปลี่ยนรหัสผ่าน</h2>
          
          <div className="space-y-4 mb-4">
            <div>
              <label className="block text-sm font-semibold text-gray-400 mb-2">รหัสผ่านใหม่</label>
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="อย่างน้อย 6 ตัว"
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-400 mb-2">ยืนยันรหัสผ่านใหม่</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="พิมพ์รหัสผ่านอีกครั้ง"
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
              />
            </div>
          </div>

          <button
            onClick={changePassword}
            disabled={changingPassword}
            className="bg-gradient-to-r from-green-500 to-emerald-500 text-white px-6 py-2 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {changingPassword ? 'กำลังเปลี่ยน...' : 'เปลี่ยนรหัสผ่าน'}
          </button>
        </div>

        {/* ลบบัญชี */}
        <div className="bg-gray-900 border border-red-500/30 rounded-2xl p-6">
          <h2 className="text-lg font-bold text-red-400 mb-2">deleteAccount</h2>
          <p className="text-gray-400 text-sm mb-4">
            การลบบัญชีจะลบข้อมูลทั้งหมดของคุณอย่างถาวร รวมถึงทริปที่คุณสร้างและข้อมูลเพื่อน
          </p>

          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="bg-red-500/20 border border-red-500/30 text-red-400 px-6 py-2 rounded-xl font-semibold hover:bg-red-500/30 transition-colors"
          >
            ลบบัญชีของฉัน
          </button>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div 
            className="bg-gray-900 border border-red-500/30 rounded-2xl p-6 max-w-md w-full"
            onClick={e => e.stopPropagation()}
          >
            <h2 className="text-xl font-bold text-red-400 mb-2">ยืนยันการลบบัญชี</h2>
            <p className="text-gray-400 mb-4">
              การดำเนินการนี้ไม่สามารถย้อนกลับได้ ข้อมูลทั้งหมดจะถูกลบอย่างถาวร
            </p>
            <p className="text-white text-sm mb-4">
              พิมพ์ <span className="font-bold text-red-400">"deleteAccount"</span> เพื่อยืนยัน
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={e => setDeleteConfirmText(e.target.value)}
              placeholder='พิมพ์ "deleteAccount"'
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:border-red-500 transition-colors mb-4"
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setDeleteConfirmText('')
                }}
                className="flex-1 bg-gray-800 border border-gray-700 text-white py-2 rounded-xl font-semibold hover:bg-gray-700 transition-colors"
              >
                ยกเลิก
              </button>
              <button
                onClick={deleteAccount}
                disabled={deleteConfirmText !== 'deleteAccount'}
                className="flex-1 bg-gradient-to-r from-red-500 to-red-600 text-white py-2 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ลบบัญชีถาวร
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}