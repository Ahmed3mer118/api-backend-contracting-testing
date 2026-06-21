-- Bank transaction composite amounts
ALTER TABLE bank_transactions ADD COLUMN IF NOT EXISTS expense_amount DECIMAL(18, 2) NOT NULL DEFAULT 0;
ALTER TABLE bank_transactions ADD COLUMN IF NOT EXISTS interest_amount DECIMAL(18, 2) NOT NULL DEFAULT 0;

-- Migrate legacy rows: expense/interest types into new columns
UPDATE bank_transactions SET expense_amount = amount WHERE type = 'expense' AND expense_amount = 0;
UPDATE bank_transactions SET interest_amount = amount WHERE type = 'interest' AND interest_amount = 0;
