'use client'
import { useState } from 'react'

type ExportData = {
  tripName: string
  members: { user_id: string, profiles: { display_name: string } | null }[]
  availability: any
  selectedMonths: { year: number, month: number }[]
}

export default function ExportButton({ data }: { data: ExportData }) {
  const [exporting, setExporting] = useState(false)

  function exportToCSV() {
    setExporting(true)
    try {
      const { tripName, members, availability, selectedMonths } = data
      
      // สร้าง CSV content
      let csv = `${tripName}\n\n`
      
      selectedMonths.forEach(({ year, month }) => {
        const monthName = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'][month]
        csv += `\n${monthName} ${year + 543}\n`
        
        const daysInMonth = new Date(year, month + 1, 0).getDate()
        const days = Array.from({ length: daysInMonth }, (_, i) => i + 1)
        
        // Header
        csv += 'ชื่อ,' + days.join(',') + '\n'
        
        // Data rows
        members.forEach(member => {
          const name = member.profiles?.display_name || 'Unknown'
          const row = [name]
          
          days.forEach(d => {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            const status = availability[member.user_id]?.[dateStr] || ''
            const statusText = 
              status === 'available' ? 'ว่าง' :
              status === 'unavailable' ? 'ไม่ว่าง' :
              status === 'tentative' ? 'ดูก่อน' :
              status === 'morning' ? 'ว่างเช้า' :
              status === 'afternoon' ? 'ว่างบ่าย' :
              status === 'evening' ? 'ว่างเย็น' : '-'
            row.push(statusText)
          })
          
          csv += row.join(',') + '\n'
        })
      })
      
      // Download
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `${tripName}_${new Date().toISOString().slice(0,10)}.csv`
      link.click()
    } catch (err) {
      console.error('Export error:', err)
      alert('เกิดข้อผิดพลาดในการ export')
    } finally {
      setExporting(false)
    }
  }

  function exportToExcel() {
    setExporting(true)
    try {
      const { tripName, members, availability, selectedMonths } = data
      
      // สร้าง HTML table
      let html = `
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              table { border-collapse: collapse; width: 100%; }
              th, td { border: 1px solid #ddd; padding: 8px; text-align: center; }
              th { background-color: #4CAF50; color: white; font-weight: bold; }
              .header-row { background-color: #f2f2f2; font-weight: bold; }
              .available { background-color: #d4edda; }
              .unavailable { background-color: #f8d7da; }
              .tentative { background-color: #fff3cd; }
            </style>
          </head>
          <body>
            <h1>${tripName}</h1>
      `
      
      selectedMonths.forEach(({ year, month }) => {
        const monthName = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'][month]
        html += `<h2>${monthName} ${year + 543}</h2><table>`
        
        const daysInMonth = new Date(year, month + 1, 0).getDate()
        const days = Array.from({ length: daysInMonth }, (_, i) => i + 1)
        
        // Header
        html += '<tr class="header-row"><th>ชื่อ</th>'
        days.forEach(d => {
          html += `<th>${d}</th>`
        })
        html += '</tr>'
        
        // Data rows
        members.forEach(member => {
          const name = member.profiles?.display_name || 'Unknown'
          html += `<tr><td><strong>${name}</strong></td>`
          
          days.forEach(d => {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            const status = availability[member.user_id]?.[dateStr] || ''
            const statusText = 
              status === 'available' ? 'ว่าง' :
              status === 'unavailable' ? 'ไม่ว่าง' :
              status === 'tentative' ? 'ดูก่อน' :
              status === 'morning' ? 'ว่างเช้า' :
              status === 'afternoon' ? 'ว่างบ่าย' :
              status === 'evening' ? 'ว่างเย็น' : '-'
            
            const className = 
              status === 'available' ? 'available' :
              status === 'unavailable' ? 'unavailable' :
              status === 'tentative' ? 'tentative' : ''
            
            html += `<td class="${className}">${statusText}</td>`
          })
          html += '</tr>'
        })
        
        html += '</table><br>'
      })
      
      html += '</body></html>'
      
      // Download as Excel
      const blob = new Blob([html], { type: 'application/vnd.ms-excel' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `${tripName}_${new Date().toISOString().slice(0,10)}.xls`
      link.click()
    } catch (err) {
      console.error('Export error:', err)
      alert('เกิดข้อผิดพลาดในการ export')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="relative inline-block">
      <button
        onClick={() => document.getElementById('export-menu')?.classList.toggle('hidden')}
        className="bg-gray-800 border border-gray-700 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gray-700 transition-colors flex items-center gap-2"
      >
        📥 Export
      </button>
      
      <div
        id="export-menu"
        className="hidden absolute right-0 mt-2 w-48 bg-gray-800 border border-gray-700 rounded-xl shadow-lg z-50"
      >
        <button
          onClick={() => {
            exportToExcel()
            document.getElementById('export-menu')?.classList.add('hidden')
          }}
          disabled={exporting}
          className="w-full text-left px-4 py-3 text-white hover:bg-gray-700 transition-colors rounded-t-xl disabled:opacity-50"
        >
          📊 Export เป็น Excel
        </button>
        <button
          onClick={() => {
            exportToCSV()
            document.getElementById('export-menu')?.classList.add('hidden')
          }}
          disabled={exporting}
          className="w-full text-left px-4 py-3 text-white hover:bg-gray-700 transition-colors rounded-b-xl disabled:opacity-50"
        >
          📄 Export เป็น CSV
        </button>
      </div>
    </div>
  )
}