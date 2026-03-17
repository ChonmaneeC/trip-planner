'use client'
import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

type Expense = {
  id: string
  category: string
  description: string
  amount: number
  currency: string
  exchange_rate: number
  paid_by: string
  created_at: string
  profiles?: { display_name: string }
}

type FoodItem = {
  name: string
  price: number
  eatenBy: string[]
}

type SplitBill = {
  id: string
  title: string
  total_amount: number
  currency: string
  exchange_rate: number
  vat_percent: number
  split_type: string
  participants: string[]
  food_items: FoodItem[]
  created_by: string
  created_at: string
  profiles?: { display_name: string }
}

type BudgetProps = {
  tripId: string
  currentUserId: string
  members: any[]
  tripName: string
}

const CURRENCIES = [
  { code: 'THB', symbol: '฿', name: 'bath (THB)' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
]

export default function BudgetManager({ tripId, currentUserId, members, tripName }: BudgetProps) {
  const [budget, setBudget] = useState<number>(0)
  const [tripCurrency, setTripCurrency] = useState('THB')
  const [tripExchangeRate, setTripExchangeRate] = useState(1)
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [splitBills, setSplitBills] = useState<SplitBill[]>([])
  const [showAddExpense, setShowAddExpense] = useState(false)
  const [showSplitBill, setShowSplitBill] = useState(false)
  const [showCurrencySettings, setShowCurrencySettings] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notes, setNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [currencySymbol, setCurrencySymbol] = useState('$');
  
  // Expense form
  const [category, setCategory] = useState('Food')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [expenseCurrency, setExpenseCurrency] = useState('THB')
  const [expenseExchangeRate, setExpenseExchangeRate] = useState('1')
  const [paidBy, setPaidBy] = useState(currentUserId)
  
  // Split bill form
  const [splitTitle, setSplitTitle] = useState('')
  const [splitTotal, setSplitTotal] = useState('')
  const [splitCurrency, setSplitCurrency] = useState('THB')
  const [splitExchangeRate, setSplitExchangeRate] = useState('1')
  const [vatPercent, setVatPercent] = useState('0')
  const [splitType, setSplitType] = useState<'equal' | 'custom'>('equal')
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([currentUserId])
  const [foodItems, setFoodItems] = useState<FoodItem[]>([])
  const [newFoodName, setNewFoodName] = useState('')
  const [newFoodPrice, setNewFoodPrice] = useState('')
  
  const supabase = createClient()

  useEffect(() => {
    loadData()
  }, [tripId])

  useEffect(() => {
    // Auto-set expense currency to trip currency
    setExpenseCurrency(tripCurrency)
    setExpenseExchangeRate(tripExchangeRate.toString())
  }, [tripCurrency, tripExchangeRate])

  useEffect(() => {
    // Auto-set split currency to trip currency
    setSplitCurrency(tripCurrency)
    setSplitExchangeRate(tripExchangeRate.toString())
  }, [tripCurrency, tripExchangeRate])

  async function loadData() {
    try {
      const { data: tripData } = await supabase
        .from('trips')
        .select('budget, trip_notes, currency, exchange_rate')
        .eq('id', tripId)
        .single()
      
      setBudget(tripData?.budget || 0)
      setNotes(tripData?.trip_notes || '')
      setTripCurrency(tripData?.currency || 'THB')
      setTripExchangeRate(tripData?.exchange_rate || 1)

      const { data: expensesData } = await supabase
        .from('expenses')
        .select('*, profiles!expenses_paid_by_fkey(display_name)')
        .eq('trip_id', tripId)
        .order('created_at', { ascending: false })

      setExpenses(expensesData || [])

      const { data: splitData } = await supabase
        .from('split_bills')
        .select('*, profiles!split_bills_created_by_fkey(display_name)')
        .eq('trip_id', tripId)
        .order('created_at', { ascending: false })

      setSplitBills(splitData || [])
      setLoading(false)
    } catch (err) {
      console.error('Load error:', err)
      setLoading(false)
    }
  }

  async function updateBudget() {
    const newBudget = parseFloat(prompt('Set a trip budget (in Baht):', budget.toString()) || '0')
    if (isNaN(newBudget) || newBudget < 0) return

    try {
      const { error } = await supabase
        .from('trips')
        .update({ budget: newBudget })
        .eq('id', tripId)

      if (error) throw error
      setBudget(newBudget)
    } catch (err) {
      console.error('Update budget error:', err)
      alert('An error occurred while updating the budget')
    }
  }

  async function updateCurrency() {
    try {
      const { error } = await supabase
        .from('trips')
        .update({ 
          currency: tripCurrency,
          exchange_rate: tripExchangeRate
        })
        .eq('id', tripId)

      if (error) throw error
      setShowCurrencySettings(false)
      alert('Currency settings saved ✓')
    } catch (err) {
      console.error('Update currency error:', err)
      alert('An error occurred while updating currency settings')
    }
  }

  async function addExpense() {
    if (!description.trim() || !amount) {
      alert('Please fill in all fields')
      return
    }

    try {
      const { error } = await supabase
        .from('expenses')
        .insert({
          trip_id: tripId,
          user_id: currentUserId,
          category,
          description: description.trim(),
          amount: parseFloat(amount),
          currency: expenseCurrency,
          exchange_rate: parseFloat(expenseExchangeRate),
          paid_by: paidBy
        })

      if (error) throw error

      setDescription('')
      setAmount('')
      setExpenseCurrency(tripCurrency)
      setExpenseExchangeRate(tripExchangeRate.toString())
      setShowAddExpense(false)
      loadData()
    } catch (err: any) {
      console.error('Add expense error:', err)
      alert(err.message || 'An error occurred while adding the expense')
    }
  }

  async function deleteExpense(expenseId: string) {
    if (!confirm('Delete this item?')) return

    try {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expenseId)

      if (error) throw error
      loadData()
    } catch (err) {
      console.error('Delete error:', err)
      alert('An error occurred while deleting the expense')
    }
  }

  function addFoodItem() {
    if (!newFoodName.trim() || !newFoodPrice) {
      alert('Please fill in all fields')
      return
    }

    setFoodItems([...foodItems, {
      name: newFoodName.trim(),
      price: parseFloat(newFoodPrice),
      eatenBy: []
    }])

    setNewFoodName('')
    setNewFoodPrice('')
  }

  function toggleEater(itemIndex: number, userId: string) {
    setFoodItems(prev => prev.map((item, i) => {
      if (i === itemIndex) {
        return {
          ...item,
          eatenBy: item.eatenBy.includes(userId)
            ? item.eatenBy.filter(id => id !== userId)
            : [...item.eatenBy, userId]
        }
      }
      return item
    }))
  }

  function removeFoodItem(index: number) {
    setFoodItems(prev => prev.filter((_, i) => i !== index))
  }

  async function createSplitBill() {
    const finalTotal = splitType === 'custom' 
      ? (calculatedTotal || totalBeforeVat).toString()
      : splitTotal

    if (!splitTitle.trim() || !finalTotal) {
      alert('Please fill in all fields')
      return
    }

    if (splitType === 'equal' && selectedParticipants.length === 0) {
      alert('Please select at least 1 person to share the bill with')
      return
    }

    if (splitType === 'custom' && foodItems.length === 0) {
      alert('Please add at least 1 food item for custom split')
      return
    }

    if (splitType === 'custom') {
      const itemsWithoutEaters = foodItems.filter(item => item.eatenBy.length === 0)
      if (itemsWithoutEaters.length > 0) {
        alert(`Please select who will eat the following items: ${itemsWithoutEaters.map(i => i.name).join(', ')}`)
        return
      }
    }

    try {
      const { error } = await supabase
        .from('split_bills')
        .insert({
          trip_id: tripId,
          created_by: currentUserId,
          title: splitTitle.trim(),
          total_amount: parseFloat(finalTotal),
          currency: splitCurrency,
          exchange_rate: parseFloat(splitExchangeRate),
          vat_percent: parseFloat(vatPercent || '0'),
          split_type: splitType,
          participants: splitType === 'equal' ? selectedParticipants : [],
          food_items: splitType === 'custom' ? foodItems : []
        })

      if (error) throw error

      setSplitTitle('')
      setSplitTotal('')
      setSplitCurrency(tripCurrency)
      setSplitExchangeRate(tripExchangeRate.toString())
      setVatPercent('0')
      setSplitType('equal')
      setSelectedParticipants([currentUserId])
      setFoodItems([])
      setShowSplitBill(false)
      loadData()
    } catch (err: any) {
      console.error('Create split bill error:', err)
      alert(err.message || 'An error occurred while creating the split bill')
    }
  }

  async function deleteSplitBill(billId: string) {
    if (!confirm('Delete this split bill?')) return

    try {
      const { error } = await supabase
        .from('split_bills')
        .delete()
        .eq('id', billId)

      if (error) throw error
      loadData()
    } catch (err) {
      console.error('Delete error:', err)
      alert('An error occurred while deleting the split bill')
    }
  }

  async function saveNotes() {
    setSavingNotes(true)
    try {
      const { error } = await supabase
        .from('trips')
        .update({ trip_notes: notes })
        .eq('id', tripId)

      if (error) throw error
      alert('Notes saved ✓')
    } catch (err: any) {
      console.error('Save notes error:', err)
      alert(err.message || 'An error occurred while saving the notes')
    } finally {
      setSavingNotes(false)
    }
  }

  function toggleParticipant(userId: string) {
    setSelectedParticipants(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    )
  }

  function calculateCustomSplit(bill: SplitBill) {
    const userTotals: { [userId: string]: number } = {}
    
    bill.food_items.forEach(item => {
      const pricePerPerson = item.eatenBy.length > 0 ? item.price / item.eatenBy.length : 0
      item.eatenBy.forEach(userId => {
        userTotals[userId] = (userTotals[userId] || 0) + pricePerPerson
      })
    })

    if (bill.vat_percent > 0) {
      Object.keys(userTotals).forEach(userId => {
        userTotals[userId] = userTotals[userId] * (1 + bill.vat_percent / 100)
      })
    }

    return userTotals
  }

  function formatCurrency(amount: number, currency: string = 'THB', exchangeRate: number = 1) {
    const curr = CURRENCIES.find(c => c.code === currency)
    const symbol = curr?.symbol || currency
    
    // If same currency as trip, show as is
    if (currency === tripCurrency) {
      return `${symbol}${amount.toLocaleString()}`
    }
    
    // Convert to trip's base currency
    const baseAmount = amount * exchangeRate / tripExchangeRate
    const baseSymbol = CURRENCIES.find(c => c.code === tripCurrency)?.symbol || tripCurrency
    
    return `${symbol}${amount.toLocaleString()} (${baseSymbol}${baseAmount.toLocaleString()})`
  }

  function exportToExcel() {
    const byPayer: { [name: string]: number } = {}
    expenses.forEach(exp => {
      const name = exp.profiles?.display_name || 'Unknown'
      const amountInThb = parseFloat(exp.amount.toString()) * (exp.exchange_rate || 1)
      byPayer[name] = (byPayer[name] || 0) + amountInThb
    })

    const byCategory: { [cat: string]: number } = {}
    expenses.forEach(exp => {
      const cat = exp.category
      const amountInThb = parseFloat(exp.amount.toString()) * (exp.exchange_rate || 1)
      byCategory[cat] = (byCategory[cat] || 0) + amountInThb
    })

    let html = `
      <html>
        <head>
          <meta charset="utf-8">
          <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            table { border-collapse: collapse; width: 100%; margin: 20px 0; }
            th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
            th { background-color: #4CAF50; color: white; font-weight: bold; }
            .total-row { background-color: #f2f2f2; font-weight: bold; }
            .chart-container { width: 45%; display: inline-block; margin: 20px 2%; }
            h1 { color: #333; }
            h2 { color: #666; margin-top: 30px; }
          </style>
        </head>
        <body>
          <h1>Trip budget: ${tripName}</h1>
          <p>Total budget: ${budget.toLocaleString()} THB</p>
          <p>Amount spent: ${expenses.reduce((s, e) => s + (parseFloat(e.amount.toString()) * (e.exchange_rate || 1)), 0).toLocaleString()} THB</p>

          <h2>Summary Chart</h2>
          <div class="chart-container">
            <canvas id="payerChart"></canvas>
          </div>
          <div class="chart-container">
            <canvas id="categoryChart"></canvas>
          </div>

          <h2>Summary by Payer</h2>
          <table>
            <tr><th>Name</th><th>Total (THB)</th></tr>
            ${Object.entries(byPayer).map(([name, total]) => 
              `<tr><td>${name}</td><td>${total.toLocaleString()}</td></tr>`
            ).join('')}
            <tr class="total-row">
              <td>Total</td>
              <td>${Object.values(byPayer).reduce((s, v) => s + v, 0).toLocaleString()}</td>
            </tr>
          </table>

          <h2>Summary by Category</h2>
          <table>
            <tr><th>Category</th><th>Total (THB)</th></tr>
            ${Object.entries(byCategory).map(([cat, total]) => 
              `<tr><td>${cat}</td><td>${total.toLocaleString()}</td></tr>`
            ).join('')}
            <tr class="total-row">
              <td>Total</td>
              <td>${Object.values(byCategory).reduce((s, v) => s + v, 0).toLocaleString()}</td>
            </tr>
          </table>

          <h2>All Expense Items</h2>
          <table>
            <tr><th>Date</th><th>Category</th><th>Description</th><th>Payer</th><th>Amount</th><th>THB</th></tr>
            ${expenses.map(exp => {
              const curr = CURRENCIES.find(c => c.code === (exp.currency || 'THB'))
              const symbol = curr?.symbol || exp.currency || '฿'
              const thb = parseFloat(exp.amount.toString()) * (exp.exchange_rate || 1)
              return `
                <tr>
                  <td>${new Date(exp.created_at).toLocaleDateString('th-TH')}</td>
                  <td>${exp.category}</td>
                  <td>${exp.description}</td>
                  <td>${exp.profiles?.display_name || 'Unknown'}</td>
                  <td>${symbol}${parseFloat(exp.amount.toString()).toLocaleString()}</td>
                  <td>${thb.toLocaleString()}฿</td>
                </tr>
              `
            }).join('')}
          </table>

          <script>
            new Chart(document.getElementById('payerChart'), {
              type: 'bar',
              data: {
                labels: ${JSON.stringify(Object.keys(byPayer))},
                datasets: [{
                  label: 'Amount (THB)',
                  data: ${JSON.stringify(Object.values(byPayer))},
                  backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF']
                }]
              },
              options: {
                responsive: true,
                plugins: { title: { display: true, text: 'Summary by Payer' } }
              }
            });

            new Chart(document.getElementById('categoryChart'), {
              type: 'pie',
              data: {
                labels: ${JSON.stringify(Object.keys(byCategory))},
                datasets: [{
                  data: ${JSON.stringify(Object.values(byCategory))},
                  backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40']
                }]
              },
              options: {
                responsive: true,
                plugins: { title: { display: true, text: 'Summary by Category' } }
              }
            });
          </script>
        </body>
      </html>
    `

    const blob = new Blob([html], { type: 'text/html' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `Budget_${tripName}_${new Date().toISOString().slice(0,10)}.html`
    link.click()
  }

  // Convert all expenses to trip's base currency
  const totalExpenses = expenses.reduce((sum, e) => {
    const expenseInTripCurrency = parseFloat(e.amount.toString()) * (e.exchange_rate || 1) / tripExchangeRate
    return sum + expenseInTripCurrency
  }, 0)
  
  const remaining = budget - totalExpenses
  const percentUsed = budget > 0 ? (totalExpenses / budget) * 100 : 0

  const expensesByCategory = expenses.reduce((acc: any, expense) => {
    const cat = expense.category
    const amountInTripCurrency = parseFloat(expense.amount.toString()) * (expense.exchange_rate || 1) / tripExchangeRate
    if (!acc[cat]) acc[cat] = 0
    acc[cat] += amountInTripCurrency
    return acc
  }, {})

  if (loading) return null

  const equalSplit = selectedParticipants.length > 0 
    ? (parseFloat(splitTotal || '0') / selectedParticipants.length) 
    : 0

  const totalBeforeVat = foodItems.reduce((sum, item) => sum + item.price, 0)
  const vatAmount = totalBeforeVat * (parseFloat(vatPercent || '0') / 100)
  const calculatedTotal = totalBeforeVat + vatAmount

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">💰 Budget And Expenses</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCurrencySettings(!showCurrencySettings)}
            className="text-sm bg-blue-500/20 border border-blue-500/30 text-blue-400 px-4 py-2 rounded-lg hover:bg-blue-500/30 transition-colors"
          >
            💱 {tripCurrency}
          </button>
          <button
            onClick={exportToExcel}
            className="text-sm bg-green-500/20 border border-green-500/30 text-green-400 px-4 py-2 rounded-lg hover:bg-green-500/30 transition-colors"
          >
            📥 Export
          </button>
          <button
            onClick={() => setShowSplitBill(!showSplitBill)}
            className="text-sm bg-purple-500/20 border border-purple-500/30 text-purple-400 px-4 py-2 rounded-lg hover:bg-purple-500/30 transition-colors"
          >
            ➗ Share Bill
          </button>
          <button
            onClick={updateBudget}
            className="text-sm bg-gray-800 border border-gray-700 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
          >
            Set Budget
          </button>
          <button
            onClick={() => setShowAddExpense(!showAddExpense)}
            className="text-sm bg-gradient-to-r from-green-500 to-emerald-500 text-white px-4 py-2 rounded-lg font-semibold hover:opacity-90 transition-opacity"
          >
            + Add Expense
          </button>
        </div>
      </div>

      {/* Currency Settings */}
      {showCurrencySettings && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 mb-6">
          <h3 className="font-semibold text-white mb-4">Currency Settings</h3>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Trip's Base Currency</label>
              <select
                value={tripCurrency}
                onChange={e => setTripCurrency(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
              >
                {CURRENCIES.map(curr => (
                  <option key={curr.code} value={curr.code}>
                    {curr.symbol} {curr.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Exchange Rate (1 {tripCurrency} = ? THB)
              </label>
              <input
                type="number"
                step="0.0001"
                value={tripExchangeRate}
                onChange={e => setTripExchangeRate(parseFloat(e.target.value) || 1)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
              />
            </div>
          </div>
          <div className="text-xs text-gray-500 mb-3">
            Example: 1 USD = 35 THB, 1 EUR = 38 THB, 1 JPY = 0.25 THB
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCurrencySettings(false)}
              className="flex-1 bg-gray-700 text-white py-2 rounded-lg text-sm hover:bg-gray-600 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={updateCurrency}
              className="flex-1 bg-blue-500 text-white py-2 rounded-lg text-sm font-semibold hover:bg-blue-600 transition-colors"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* Budget Summary */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4">
          <div className="text-xs text-gray-400 mb-1">Total Budget</div>
          <div className="text-2xl font-bold text-white">{currencySymbol}{budget.toLocaleString()}</div>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4">
          <div className="text-xs text-gray-400 mb-1">Used</div>
          <div className="text-2xl font-bold text-red-400">{currencySymbol}{totalExpenses.toLocaleString()}</div>
        </div>
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4">
          <div className="text-xs text-gray-400 mb-1">Remaining</div>
          <div className={`text-2xl font-bold ${remaining >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {currencySymbol}{remaining.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      {budget > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-gray-400">Used {percentUsed.toFixed(0)}%</span>
            <span className={`font-semibold ${
              percentUsed >= 100 ? 'text-red-400' : percentUsed >= 80 ? 'text-yellow-400' : 'text-green-400'
            }`}>
              {percentUsed >= 100 ? 'Over Budget!' : percentUsed >= 80 ? 'Running Low' : 'Safe'}
            </span>
          </div>
          <div className="h-3 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all ${
                percentUsed >= 100 ? 'bg-gradient-to-r from-red-500 to-red-600' :
                percentUsed >= 80 ? 'bg-gradient-to-r from-yellow-500 to-orange-500' :
                'bg-gradient-to-r from-green-500 to-emerald-500'
              }`}
              style={{ width: `${Math.min(percentUsed, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Split Bill Form */}
      {showSplitBill && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 mb-6">
          <h3 className="font-semibold text-white mb-4">Share Bill (Calculate Split)</h3>
          
          <div className="mb-3">
            <label className="block text-xs text-gray-400 mb-1">Bill Name</label>
            <input
              type="text"
              value={splitTitle}
              onChange={e => setSplitTitle(e.target.value)}
              placeholder="e.g., Dinner Expense"
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Currency</label>
              <select
                value={splitCurrency}
                onChange={e => setSplitCurrency(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
              >
                {CURRENCIES.map(curr => (
                  <option key={curr.code} value={curr.code}>
                    {curr.symbol} {curr.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Exchange Rate (1 {splitCurrency} = ? THB)
              </label>
              <input
                type="number"
                step="0.0001"
                value={splitExchangeRate}
                onChange={e => setSplitExchangeRate(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
              />
            </div>
          </div>

          <div className="mb-3">
            <label className="block text-xs text-gray-400 mb-2">Split Method</label>
            <div className="flex gap-2">
              <button
                onClick={() => setSplitType('equal')}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  splitType === 'equal' 
                    ? 'bg-purple-500 text-white' 
                    : 'bg-gray-700 text-gray-300'
                }`}
              >
                Split Equally
              </button>
              <button
                onClick={() => setSplitType('custom')}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  splitType === 'custom' 
                    ? 'bg-purple-500 text-white' 
                    : 'bg-gray-700 text-gray-300'
                }`}
              >
                Custom Split
              </button>
            </div>
          </div>

          {/* Equal Split */}
          {splitType === 'equal' && (
            <>
              <div className="mb-3">
                <label className="block text-xs text-gray-400 mb-1">
                  Total Amount ({CURRENCIES.find(c => c.code === splitCurrency)?.symbol})
                </label>
                <input
                  type="number"
                  value={splitTotal}
                  onChange={e => setSplitTotal(e.target.value)}
                  placeholder="0"
                  className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Enter the total amount from the bill (including VAT)
                </div>
              </div>

              <div className="mb-3">
                <label className="block text-xs text-gray-400 mb-2">Select People to Share the Bill</label>
                <div className="space-y-2">
                  {members.map(member => {
                    const isSelected = selectedParticipants.includes(member.user_id)
                    return (
                      <button
                        key={member.user_id}
                        onClick={() => toggleParticipant(member.user_id)}
                        className={`w-full p-3 rounded-lg border-2 transition-all text-left ${
                          isSelected 
                            ? 'border-purple-500 bg-purple-500/20' 
                            : 'border-gray-700 bg-gray-900'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">
                            {member.profiles?.display_name || 'Unknown'}
                          </span>
                          {isSelected && (
                            <span className="text-sm text-purple-400">
                              {formatCurrency(equalSplit, splitCurrency, parseFloat(splitExchangeRate))}
                            </span>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {selectedParticipants.length > 0 && (
                <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-3 mb-3">
                  <div className="text-sm text-purple-400">
                    Each person pays: <span className="font-bold">
                      {formatCurrency(equalSplit, splitCurrency, parseFloat(splitExchangeRate))}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Custom Split */}
          {splitType === 'custom' && (
            <>
              <div className="mb-3">
                <label className="block text-xs text-gray-400 mb-1">% VAT (if any)</label>
                <input
                  type="number"
                  value={vatPercent}
                  onChange={e => setVatPercent(e.target.value)}
                  placeholder="0"
                  className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Enter 0 if the total amount includes VAT, or 7 if it does not include VAT 7%
                </div>
              </div>

              <div className="mb-3">
                <label className="block text-xs text-gray-400 mb-2">
                  Add Food Items (Price {parseFloat(vatPercent) > 0 ? 'Before VAT' : 'Including VAT'} - {CURRENCIES.find(c => c.code === splitCurrency)?.symbol})
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={newFoodName}
                    onChange={e => setNewFoodName(e.target.value)}
                    placeholder="Menu Name"
                    className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
                  />
                  <input
                    type="number"
                    value={newFoodPrice}
                    onChange={e => setNewFoodPrice(e.target.value)}
                    placeholder="Price"
                    className="w-24 bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
                  />
                  <button
                    onClick={addFoodItem}
                    className="bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-green-600"
                  >
                    +
                  </button>
                </div>
              </div>

              {foodItems.length > 0 && (
                <div className="mb-3 space-y-2">
                  {foodItems.map((item, idx) => (
                    <div key={idx} className="bg-gray-900 border border-gray-700 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <span className="font-semibold text-white">{item.name}</span>
                          <span className="text-sm text-gray-400 ml-2">
                            {CURRENCIES.find(c => c.code === splitCurrency)?.symbol}{item.price.toFixed(2)}
                          </span>
                        </div>
                        <button
                          onClick={() => removeFoodItem(idx)}
                          className="text-red-400 hover:text-red-300 text-sm"
                        >
                          Delete
                        </button>
                      </div>
                      <div className="text-xs text-gray-400 mb-1">Who is eating?</div>
                      <div className="flex flex-wrap gap-1">
                        {members.map(member => {
                          const isEating = item.eatenBy.includes(member.user_id)
                          return (
                            <button
                              key={member.user_id}
                              onClick={() => toggleEater(idx, member.user_id)}
                              className={`px-2 py-1 rounded text-xs font-semibold transition-colors ${
                                isEating
                                  ? 'bg-purple-500 text-white'
                                  : 'bg-gray-700 text-gray-300'
                              }`}
                            >
                              {member.profiles?.display_name || 'Unknown'}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {foodItems.length > 0 && (
                <div className="bg-gray-900 border border-gray-700 rounded-lg p-3 mb-3">
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between text-gray-400">
                      <span>Total{parseFloat(vatPercent) > 0 ? ' before VAT' : ''}:</span>
                      <span className="text-white">
                        {CURRENCIES.find(c => c.code === splitCurrency)?.symbol}{totalBeforeVat.toFixed(2)}
                      </span>
                    </div>
                    {parseFloat(vatPercent) > 0 && (
                      <>
                        <div className="flex justify-between text-gray-400">
                          <span>VAT {vatPercent}%:</span>
                          <span className="text-white">
                            {CURRENCIES.find(c => c.code === splitCurrency)?.symbol}{vatAmount.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between font-bold text-white pt-2 border-t border-gray-700">
                          <span>Total Amount:</span>
                          <span>
                            {formatCurrency(calculatedTotal, splitCurrency, parseFloat(splitExchangeRate))}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowSplitBill(false)
                setSplitTitle('')
                setSplitTotal('')
                setSplitCurrency(tripCurrency)
                setSplitExchangeRate(tripExchangeRate.toString())
                setVatPercent('0')
                setFoodItems([])
                setSelectedParticipants([currentUserId])
              }}
              className="flex-1 bg-gray-700 text-white py-2 rounded-lg text-sm hover:bg-gray-600 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={createSplitBill}
              className="flex-1 bg-purple-500 text-white py-2 rounded-lg text-sm font-semibold hover:bg-purple-600 transition-colors"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* Add Expense Form */}
      {showAddExpense && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 mb-6">
          <h3 className="font-semibold text-white mb-4">Add Expense</h3>
          
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
              >
                <option value="Food">🍔 Food</option>
                <option value="Accommodation">🏨 Accommodation</option>
                <option value="Transportation">🚗 Transportation</option>
                <option value="Activities">🎯 Activities</option>
                <option value="Shopping">🛍️ Shopping</option>
                <option value="Others">📦 Others</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Currency</label>
              <select
                value={expenseCurrency}
                onChange={e => setExpenseCurrency(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
              >
                {CURRENCIES.map(curr => (
                  <option key={curr.code} value={curr.code}>
                    {curr.symbol} {curr.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Amount ({CURRENCIES.find(c => c.code === expenseCurrency)?.symbol})
              </label>
              <input
                type="number"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Exchange Rate (1 {expenseCurrency} = ? ฿)
              </label>
              <input
                type="number"
                step="0.0001"
                value={expenseExchangeRate}
                onChange={e => setExpenseExchangeRate(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
              />
            </div>
          </div>

          <div className="mb-3">
            <label className="block text-xs text-gray-400 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="e.g., Lunch expense"
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
            />
          </div>
          
          <div className="mb-4">
            <label className="block text-xs text-gray-400 mb-1">Paid By</label>
            <select
              value={paidBy}
              onChange={e => setPaidBy(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
            >
              {members.map(m => (
                <option key={m.user_id} value={m.user_id}>
                  {m.profiles?.display_name || 'Unknown'}
                </option>
              ))}
            </select>
          </div>

          {amount && (
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 mb-3">
              <div className="text-sm text-blue-400">
                Equal to: <span className="font-bold">
                  {formatCurrency(parseFloat(amount), expenseCurrency, parseFloat(expenseExchangeRate))}
                </span>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => setShowAddExpense(false)}
              className="flex-1 bg-gray-700 text-white py-2 rounded-lg text-sm hover:bg-gray-600 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={addExpense}
              className="flex-1 bg-green-500 text-white py-2 rounded-lg text-sm font-semibold hover:bg-green-600 transition-colors"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* Split Bills List */}
      {splitBills.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">Split Bills ({splitBills.length})</h3>
          <div className="space-y-2">
            {splitBills.map(bill => {
              const customSplit = bill.split_type === 'custom' ? calculateCustomSplit(bill) : {}

              return (
                <div key={bill.id} className="bg-gray-800 border border-gray-700 rounded-lg p-3">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="font-semibold text-white mb-1">{bill.title}</div>
                      <div className="text-xs text-gray-400">
                        Created by {bill.profiles?.display_name} • {new Date(bill.created_at).toLocaleDateString('th-TH')}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-white">
                        {formatCurrency(bill.total_amount, bill.currency || 'THB', bill.exchange_rate || 1)}
                      </div>
                      {bill.vat_percent > 0 && (
                        <div className="text-xs text-gray-400">+ VAT {bill.vat_percent}%</div>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-xs text-purple-400 mb-2">
                    {bill.split_type === 'equal' 
                      ? `Divided equally: ${formatCurrency(
                          bill.total_amount / bill.participants.length,
                          bill.currency || 'THB',
                          bill.exchange_rate || 1
                        )}/person`
                      : `Custom split${bill.vat_percent > 0 ? ` (+ VAT ${bill.vat_percent}%)` : ''}`
                    }
                  </div>

                  {bill.split_type === 'equal' ? (
                    <div className="flex flex-wrap gap-1">
                      {bill.participants.map(userId => {
                        const name = members.find(m => m.user_id === userId)?.profiles?.display_name || 'Unknown'
                        const amount = bill.total_amount / bill.participants.length
                        
                        return (
                          <span key={userId} className="text-xs bg-purple-500/20 text-purple-300 px-2 py-1 rounded">
                            {name}: {formatCurrency(amount, bill.currency || 'THB', bill.exchange_rate || 1)}
                          </span>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {Object.entries(customSplit).map(([userId, amount]: [string, any]) => {
                        const name = members.find(m => m.user_id === userId)?.profiles?.display_name || 'Unknown'
                        return (
                          <div key={userId} className="text-xs bg-purple-500/20 text-purple-300 px-2 py-1 rounded">
                            {name}: {formatCurrency(amount, bill.currency || 'THB', bill.exchange_rate || 1)}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {bill.created_by === currentUserId && (
                    <button
                      onClick={() => deleteSplitBill(bill.id)}
                      className="text-xs text-red-400 hover:text-red-300 mt-2"
                    >
                      🗑️ delete
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Expenses by Category */}
      {Object.keys(expensesByCategory).length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">Summary by Category</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.entries(expensesByCategory).map(([cat, total]: [string, any]) => (
              <div key={cat} className="bg-gray-800 border border-gray-700 rounded-lg p-3">
                <div className="text-xs text-gray-400">{cat}</div>
                <div className="text-lg font-bold text-white">{currencySymbol}{total.toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expenses List */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-3">Expenses List ({expenses.length})</h3>
        {expenses.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <div className="text-4xl mb-2">💸</div>
            <p>No expenses yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {expenses.map(expense => (
              <div key={expense.id} className="bg-gray-800 border border-gray-700 rounded-lg p-3 flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs bg-gray-700 px-2 py-0.5 rounded text-gray-300">{expense.category}</span>
                    <span className="text-sm font-semibold text-white">{expense.description}</span>
                  </div>
                  <div className="text-xs text-gray-400">
                    Paid by {expense.profiles?.display_name || 'Unknown'} • {new Date(expense.created_at).toLocaleDateString('th-TH')}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-lg font-bold text-white">
                    {formatCurrency(
                      parseFloat(expense.amount.toString()),
                      expense.currency || 'THB',
                      expense.exchange_rate || 1
                    )}
                  </div>
                  {expense.paid_by === currentUserId && (
                    <button
                      onClick={() => deleteExpense(expense.id)}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      🗑️
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Notes */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-white">📝 Notes / Trip Plan</h3>
          <button
            onClick={saveNotes}
            disabled={savingNotes}
            className="text-sm bg-blue-500 text-white px-3 py-1.5 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50"
          >
            {savingNotes ? 'Saving...' : 'Save'}
          </button>
        </div>
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Write your trip plan, things to prepare, or any other notes..."
          className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 resize-none"
          rows={6}
        />
      </div>
    </div>
  )
}