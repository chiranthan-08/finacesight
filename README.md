# Finova – Smart Digital Banking & Finance Platform

A full-stack, interactive **simulated digital banking platform** built with React, Tailwind CSS, Recharts, Node.js, Express, MongoDB, and Mongoose.

> **Simulated Banking Environment:** All balances, account numbers, virtual debit cards, deposits, withdrawals, bill payments, and transfers are 100% fictional and simulated for testing and demonstration. No real money or bank credentials are ever processed.

## Features
- **Authentication & Security:** Registration, JWT login, bcrypt hashing, simulated email verification, forgot/reset password, profile management, and role-based access control.
- **Dashboard:** Live Total & Available Balance, Income, Expenses, Monthly Savings, Income vs. Expense bar chart, Balance History area chart, Spending Breakdown donut chart, Quick Actions, Virtual Card preview, and Recent Transactions.
- **Atomic Money Transfer System:** Recipient search (name, email, Account ID), 2-step Review & Confirm flow, MongoDB ACID transactions (with conditional balance checks & idempotency keys to prevent overdrafts and duplicate transfers), instant sender + receiver balance updates, and printable receipts.
- **Add & Withdraw Money:** Simulated payment gateway (Card / ACH / Digital Wallet) and withdrawals with full server-side validation.
- **Transaction History:** Search, type/status/direction/account filtering, date-range picker, sorting, pagination, receipt modal, and CSV export.
- **Payments & Bills:** Electricity, Water, Mobile Recharge, Internet, Shopping, Education, and Rent payments linked directly to accounts or virtual cards.
- **Cards & Multi-Account Management:** Open Checking/Savings/Business/Investment accounts with unique IDs, issue fictional virtual debit cards, reveal simulated details, freeze/unfreeze cards, toggle spending controls, adjust limits, and view card transaction history.
- **Budgets:** Monthly category caps with live spent progress bars and warning/exceeded indicators.
- **AI Finance Assistant:** Conversational assistant powered by live MongoDB aggregations (monthly summaries, spending analysis, unnecessary expense detection, saving strategies, 50/30/20 budget recommendations). Optional `GEMINI_API_KEY` support.
- **Notifications:** Real-time alerts for sent/received transfers, payments, low balance warnings, and failed transactions.
- **Admin Dashboard:** Total users, volume, success/failed/flagged counts, monthly volume chart, user suspension/activation, transaction monitoring, and suspicious activity flagging.

## Demo Accounts (Pre-seeded)
| Role | Email | Password | Balance |
| :--- | :--- | :--- | :--- |
| Customer | `alex@finova.demo` | `Demo@1234` | $43,250.75 (Checking + Savings) |
| Customer | `maya@finova.demo` | `Demo@1234` | $9,620.40 |
| Customer | `liam@finova.demo` | `Demo@1234` | $42,380.25 |
| Customer | `priya@finova.demo` | `Demo@1234` | $5,410.50 |
| Admin | `admin@finova.demo` | `Admin@1234` | $250,000.00 |

## MongoDB Collections
1. `users`
2. `accounts`
3. `transactions`
4. `payments`
5. `notifications`
6. `budgets`
7. `cards`

## Running Locally
```bash
# Install all dependencies
npm run install:all

# Start both backend (port 5000) and frontend (port 5173)
npm run dev
```

### Connecting MongoDB Atlas
Edit `server/.env` and set `MONGODB_URI` to your MongoDB Atlas connection string:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/finova?retryWrites=true&w=majority
```
If `MONGODB_URI` is left blank, Finova automatically starts a local persistent MongoDB ReplicaSet (`mongodb-memory-server`) so ACID transactions and all 7 collections work out of the box with zero setup!
