import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import { EXPENSE_CATEGORIES } from '../../../utils/constants';
import { todayIsoDate } from '../../../utils/formatDate';

interface ExpenseFormProps {
  onAddExpense: (category: string, description: string, amountUsd: string, expenseDate: string) => Promise<void>;
}

export function ExpenseForm({ onAddExpense }: ExpenseFormProps) {
  const [category, setCategory] = useState('UTILITIES');
  const [description, setDescription] = useState('');
  const [amountUsd, setAmountUsd] = useState('150');
  const [expenseDate, setExpenseDate] = useState(() => todayIsoDate());

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onAddExpense(category, description, amountUsd, expenseDate);
    setDescription('');
  }

  return (
    <Card title="Record Expense">
      <form onSubmit={handleSubmit}>
        <div className="row g-3 mb-3">
          <div className="col-12 col-sm-6 col-lg-3">
            <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="col-12 col-sm-6 col-lg-3">
            <Input placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} required />
          </div>
          <div className="col-12 col-sm-6 col-lg-3">
            <Input type="number" step="0.01" placeholder="Amount" value={amountUsd} onChange={(e) => setAmountUsd(e.target.value)} required />
          </div>
          <div className="col-12 col-sm-6 col-lg-3">
            <Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} required />
          </div>
        </div>
        <Button variant="primary" type="submit">Add Expense</Button>
      </form>
    </Card>
  );
}
