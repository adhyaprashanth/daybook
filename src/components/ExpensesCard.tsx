import { useState } from 'react';
import { Plus, Receipt, Trash2 } from 'lucide-react';
import type { DateKey, ExpenseCategory, ExpenseEntry } from '../types/daybook';
import { getMonthPrefix, getWeekStartKey } from '../lib/dates';

interface ExpensesCardProps {
  selectedDate: DateKey;
  currencySymbol: string;
  expenses: ExpenseEntry[];
  onAddExpense: (amount: number, category: ExpenseCategory, label: string) => void;
  onDeleteExpense: (id: string) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Food',
  'Transport',
  'Shopping',
  'Entertainment',
  'Other',
];

export function ExpensesCard({
  selectedDate,
  currencySymbol,
  expenses,
  onAddExpense,
  onDeleteExpense,
}: ExpensesCardProps) {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [label, setLabel] = useState('');

  const weekStart = getWeekStartKey(selectedDate);
  const monthPrefix = getMonthPrefix(selectedDate);

  const dayExpenses = expenses.filter((e) => e.date === selectedDate);
  const dayTotal = dayExpenses.reduce((sum, e) => sum + e.amount, 0);

  const weekTotal = expenses
    .filter((e) => e.date >= weekStart && e.date <= selectedDate)
    .reduce((sum, e) => sum + e.amount, 0);

  const monthTotal = expenses
    .filter((e) => getMonthPrefix(e.date) === monthPrefix && e.date <= selectedDate)
    .reduce((sum, e) => sum + e.amount, 0);

  const formatMoney = (val: number) => `${currencySymbol}${val.toFixed(2)}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!Number.isFinite(num) || num <= 0 || !label.trim()) return;
    onAddExpense(Math.round(num * 100) / 100, category, label.trim());
    setAmount('');
    setLabel('');
  };

  return (
    <section className="sheet-card col-6" aria-labelledby="expenses-heading">
      <div className="sheet-header">
        <div className="sheet-title-group">
          <span className="sheet-icon" aria-hidden="true">
            <Receipt size={18} />
          </span>
          <div>
            <h2 id="expenses-heading" className="sheet-title">Quick expense & impulse log</h2>
            <p className="sheet-meta">Log spending in seconds</p>
          </div>
        </div>
      </div>

      <div className="expense-totals">
        <div className="expense-total-box">
          <div className="expense-total-val">{formatMoney(dayTotal)}</div>
          <div className="expense-total-lbl">Selected day</div>
        </div>
        <div className="expense-total-box">
          <div className="expense-total-val">{formatMoney(weekTotal)}</div>
          <div className="expense-total-lbl">This week</div>
        </div>
        <div className="expense-total-box">
          <div className="expense-total-val">{formatMoney(monthTotal)}</div>
          <div className="expense-total-lbl">This month</div>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="pill-group" role="group" aria-label="Expense category">
          {EXPENSE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`pill ${category === cat ? 'pill--active' : ''}`}
              onClick={() => setCategory(cat)}
              aria-pressed={category === cat}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="form-row">
          <input
            className="input mono"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-label="Amount"
            style={{ flex: '0 1 110px' }}
          />
          <input
            className="input"
            type="text"
            placeholder="Short label (e.g., Matcha latte)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            aria-label="Expense label"
            style={{ flex: '2 1 180px' }}
          />
          <button type="submit" className="btn btn--primary btn--sm">
            <Plus size={15} />
            <span>Add</span>
          </button>
        </div>
      </form>

      {dayExpenses.length === 0 ? (
        <p className="empty-note">No spending logged for this day.</p>
      ) : (
        <div className="log-scroll">
          {dayExpenses.map((item) => (
            <div key={item.id} className="habit-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flexWrap: 'wrap' }}>
                <span className="tag">{item.category}</span>
                <span className="habit-name">{item.label}</span>
              </div>
              <div className="row-actions">
                <span className="mono" style={{ fontWeight: 600, marginRight: '4px' }}>
                  {formatMoney(item.amount)}
                </span>
                <button
                  type="button"
                  className="btn btn--ghost btn-icon--sm"
                  onClick={() => onDeleteExpense(item.id)}
                  aria-label={`Delete ${item.label}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
