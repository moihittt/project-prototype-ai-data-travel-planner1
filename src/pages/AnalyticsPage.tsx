import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BUDGET_CATEGORY_META } from '../data/seedData';
import type { BudgetCategoryKey, ExpenseCategoryKey, ExpenseEntry } from '../types/travel';
import { formatInr } from '../utils/budget';

const normalizeExpenseCategory = (cat: ExpenseCategoryKey): BudgetCategoryKey => {
  if (cat === 'activities') return 'adventureActivities';
  if (cat === 'miscellaneous') return 'shoppingMisc';
  if (cat === 'transportation') return 'outboundTransport';
  return cat;
};

interface AnalyticsPageProps {
  expenses: ExpenseEntry[];
  travellers: number;
  totalBudgetInr: number;
  activeTripId: string;
  onAddExpense: (entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => void;
  onUpdateExpense: (entry: ExpenseEntry) => void;
  onDeleteExpense: (id: string) => void;
}

export function AnalyticsPage({
  expenses,
  travellers,
  totalBudgetInr,
  activeTripId,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
}: AnalyticsPageProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BudgetCategoryKey>('food');
  const [scope, setScope] = useState<'group' | 'individual'>('group');
  const [estimatedInr, setEstimatedInr] = useState<number>(0);
  const [actualInr, setActualInr] = useState<number>(0);
  const [paidBy, setPaidBy] = useState('Shared');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const totalEstimated = expenses.reduce((sum, e) => sum + e.estimatedInr, 0);
    const totalActual = expenses.reduce((sum, e) => sum + e.actualInr, 0);
    const remainingBudget = totalBudgetInr - totalActual;
    const utilizationActual =
      totalBudgetInr > 0 ? Math.round((totalActual / totalBudgetInr) * 1000) / 10 : 0;
    const perPersonActual = Math.round(totalActual / Math.max(1, travellers));

    const totalsByCat = new Map<string, number>();
    expenses.forEach((e) => {
      const k = normalizeExpenseCategory(e.category);
      totalsByCat.set(k, (totalsByCat.get(k) || 0) + e.actualInr);
    });
    let highestLabel = 'None';
    let highestValue = 0;
    totalsByCat.forEach((val, key) => {
      if (val > highestValue) {
        highestValue = val;
        highestLabel = BUDGET_CATEGORY_META.find((m) => m.key === key)?.shortLabel || key;
      }
    });

    return {
      totalEstimated,
      totalActual,
      remainingBudget,
      utilizationActual,
      perPersonActual,
      highestLabel,
      highestValue,
    };
  }, [expenses, travellers, totalBudgetInr]);

  const categoryChartData = useMemo(() => {
    return BUDGET_CATEGORY_META.map((meta) => {
      const items = expenses.filter((e) => normalizeExpenseCategory(e.category) === meta.key);
      return {
        category: meta.shortLabel,
        Estimated: items.reduce((s, e) => s + e.estimatedInr, 0),
        Actual: items.reduce((s, e) => s + e.actualInr, 0),
      };
    }).filter((row) => row.Estimated > 0 || row.Actual > 0);
  }, [expenses]);

  const dailyChartData = useMemo(() => {
    const byDate = new Map<string, number>();
    expenses.forEach((e) => {
      byDate.set(e.date, (byDate.get(e.date) || 0) + e.actualInr);
    });
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, Actual]) => ({ date: d.slice(5), Actual }));
  }, [expenses]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('food');
    setScope('group');
    setEstimatedInr(0);
    setActualInr(0);
    setPaidBy('Shared');
    setDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setError(null);
  };

  const startEdit = (entry: ExpenseEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setCategory(normalizeExpenseCategory(entry.category));
    setScope(entry.scope || 'group');
    setEstimatedInr(entry.estimatedInr);
    setActualInr(entry.actualInr);
    setPaidBy(entry.paidBy);
    setDate(entry.date);
    setNotes(entry.notes || '');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter an expense title.');
      return;
    }
    if (estimatedInr < 0 || actualInr < 0) {
      setError('Amounts cannot be negative.');
      return;
    }
    setError(null);

    if (editingId) {
      const existing = expenses.find((item) => item.id === editingId);
      if (existing) {
        onUpdateExpense({
          ...existing,
          title: title.trim(),
          category,
          scope,
          estimatedInr: Math.round(estimatedInr),
          actualInr: Math.round(actualInr),
          paidBy: paidBy.trim() || 'Shared',
          date,
          notes: notes.trim() || undefined,
        });
      }
    } else {
      onAddExpense({
        tripId: activeTripId,
        title: title.trim(),
        category,
        scope,
        estimatedInr: Math.round(estimatedInr),
        actualInr: Math.round(actualInr),
        paidBy: paidBy.trim() || 'Shared',
        date,
        notes: notes.trim() || undefined,
      });
    }
    resetForm();
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          Expense analytics dashboard
        </h1>
        <p className="text-sm text-[#5C6560]">
          Track individual or group spend, compare estimated vs actual totals, and monitor daily
          burn rate against your trip budget.
        </p>
      </header>

      {/* 5-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border border-[#E5E3DC] bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5E3DC]">
        <div className="p-4">
          <div className="text-xs text-[#5C6560]">Total estimated</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#1C211E] tabular-nums">
            {formatInr(summary.totalEstimated)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5C6560]">{expenses.length} items</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C6560]">Actual spend</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#14362B] tabular-nums">
            {formatInr(summary.totalActual)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5C6560]">
            {formatInr(summary.perPersonActual)}/pax
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C6560]">Remaining budget</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              summary.remainingBudget < 0 ? 'text-[#B3391E]' : 'text-[#14362B]'
            }`}
          >
            {formatInr(summary.remainingBudget)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5C6560]">
            of {formatInr(totalBudgetInr)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C6560]">Utilization</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#1C211E] tabular-nums">
            {summary.utilizationActual}%
          </div>
          <div className="mt-0.5 text-[11px] text-[#5C6560]">Budget consumed</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C6560]">Highest category</div>
          <div className="mt-1 font-display text-lg font-semibold text-[#C86428]">
            {summary.highestLabel}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#5C6560] tabular-nums">
            {formatInr(summary.highestValue)}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              Estimated vs actual by category
            </h2>
            <div className="h-[280px] w-full">
              {categoryChartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-[#5C6560]">
                  Log an expense to populate the chart.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryChartData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE3" vertical={false} />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#5C6560' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#5C6560' }}
                      tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip formatter={(val: unknown) => formatInr(Number(val) || 0)} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Estimated" fill="#14362B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Actual" fill="#C86428" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <section className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              Daily expense summary
            </h2>
            <div className="h-[200px] w-full">
              {dailyChartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-[#5C6560]">
                  No daily spending recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#5C6560' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#5C6560' }}
                      tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip formatter={(val: unknown) => formatInr(Number(val) || 0)} />
                    <Area
                      type="monotone"
                      dataKey="Actual"
                      stroke="#14362B"
                      fill="#14362B"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>

        {/* Add / Edit Expense Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              {editingId ? 'Edit expense' : 'Add actual expense'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#5C6560] hover:text-[#1C211E] inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#3F4843]">Expense description</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Manali Solang cab share"
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#3F4843]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BudgetCategoryKey)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm"
              >
                {BUDGET_CATEGORY_META.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#3F4843]">Scope</span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as 'group' | 'individual')}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm"
              >
                <option value="group">Group expense</option>
                <option value="individual">Individual expense</option>
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#3F4843]">Estimated (INR)</span>
              <input
                type="number"
                min={0}
                value={estimatedInr}
                onChange={(e) => setEstimatedInr(Number(e.target.value) || 0)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#3F4843]">Actual (INR)</span>
              <input
                type="number"
                min={0}
                value={actualInr}
                onChange={(e) => setActualInr(Number(e.target.value) || 0)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#3F4843]">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-xs"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#3F4843]">Paid by</span>
              <input
                type="text"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] text-sm"
              />
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#3F4843]">Notes (optional)</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] text-sm"
            />
          </label>

          {error && <p className="text-xs text-[#992F17]">{error}</p>}

          <button
            type="submit"
            className="w-full h-10 rounded-lg bg-[#14362B] text-white text-sm font-medium hover:bg-[#1E4A3B] inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'Update expense' : 'Add expense'}</span>
          </button>
        </form>
      </div>

      {/* Expense Ledger Table */}
      <section className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEAE3] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#1C211E]">Expense ledger</h2>
          <span className="text-xs text-[#5C6560]">{expenses.length} entries</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#ECEAE3] bg-[#FAF9F6] text-xs text-[#5C6560]">
                <th className="py-3 px-5 font-medium">Item</th>
                <th className="py-3 px-5 font-medium">Category</th>
                <th className="py-3 px-5 font-medium">Scope</th>
                <th className="py-3 px-5 font-medium">Date</th>
                <th className="py-3 px-5 font-medium text-right">Estimated</th>
                <th className="py-3 px-5 font-medium text-right">Actual</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFE9]">
              {expenses.map((entry) => {
                const normKey = normalizeExpenseCategory(entry.category);
                const catLabel =
                  BUDGET_CATEGORY_META.find((m) => m.key === normKey)?.shortLabel || entry.category;
                const diff = entry.actualInr - entry.estimatedInr;
                return (
                  <tr key={entry.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#1C211E]">{entry.title}</div>
                      {entry.notes && (
                        <div className="text-xs text-[#5C6560] mt-0.5">{entry.notes}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-[#3F4843] whitespace-nowrap">
                      {catLabel}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-[#5C6560] capitalize">
                      {entry.scope || 'group'}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-[#5C6560] tabular-nums whitespace-nowrap">
                      {entry.date}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs text-[#5C6560] tabular-nums whitespace-nowrap">
                      {formatInr(entry.estimatedInr)}
                    </td>
                    <td
                      className={`py-3.5 px-5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                        diff > 0 ? 'text-[#B3391E]' : 'text-[#14362B]'
                      }`}
                    >
                      {formatInr(entry.actualInr)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          className="p-1.5 rounded-md text-[#5C6560] hover:text-[#14362B] hover:bg-[#E6EFEA]"
                          aria-label={`Edit ${entry.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(entry.id)}
                          className="p-1.5 rounded-md text-[#5C6560] hover:text-[#B3391E] hover:bg-[#F9ECE9]"
                          aria-label={`Delete ${entry.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
