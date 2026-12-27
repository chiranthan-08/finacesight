import { Account } from '../models/account.model.js';
import { Transaction } from '../models/transaction.model.js';
import { Budget } from '../models/budget.model.js';
import { roundMoney } from '../utils/helpers.js';

/**
 * Computes rich real-time financial context directly from the user's MongoDB records.
 */
export async function buildFinancialSnapshot(userId) {
  const accounts = await Account.find({ userId });
  const totalBalance = roundMoney(accounts.reduce((s, a) => s + a.balance, 0));

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const recentTxs = await Transaction.find({
    status: 'success',
    createdAt: { $gte: prevMonthStart },
    $or: [{ senderUserId: userId }, { receiverUserId: userId }],
  }).sort({ createdAt: -1 });

  let monthIncome = 0;
  let monthExpenses = 0;
  let prevMonthExpenses = 0;
  const categoryTotals = {};
  const merchantTotals = {};
  const highExpenses = [];

  for (const tx of recentTxs) {
    const isIncoming = tx.receiverUserId && tx.receiverUserId.equals(userId);
    const isOutgoing = tx.senderUserId && tx.senderUserId.equals(userId);
    const inCurrentMonth = tx.createdAt >= monthStart;

    // Skip internal transfers between own accounts for income/expense totals
    if (isIncoming && isOutgoing) continue;

    if (inCurrentMonth) {
      if (isIncoming) {
        monthIncome += tx.amount;
      } else if (isOutgoing) {
        monthExpenses += tx.amount;
        const cat = tx.category || 'Other';
        categoryTotals[cat] = roundMoney((categoryTotals[cat] || 0) + tx.amount);
        const merchant = tx.receiverName || 'Unknown';
        merchantTotals[merchant] = roundMoney((merchantTotals[merchant] || 0) + tx.amount);
        if (tx.amount >= 250 && ['Shopping', 'Dining', 'Entertainment', 'Subscriptions'].includes(cat)) {
          highExpenses.push({
            description: tx.description || tx.receiverName,
            category: cat,
            amount: tx.amount,
            date: tx.createdAt,
          });
        }
      }
    } else if (isOutgoing) {
      prevMonthExpenses += tx.amount;
    }
  }

  monthIncome = roundMoney(monthIncome);
  monthExpenses = roundMoney(monthExpenses);
  prevMonthExpenses = roundMoney(prevMonthExpenses);
  const monthlySavings = roundMoney(monthIncome - monthExpenses);
  const savingsRate = monthIncome > 0 ? roundMoney((monthlySavings / monthIncome) * 100) : 0;

  const sortedCategories = Object.entries(categoryTotals)
    .map(([category, amount]) => ({
      category,
      amount,
      share: monthExpenses > 0 ? roundMoney((amount / monthExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const budgets = await Budget.find({ userId });
  const budgetInsights = budgets.map((b) => {
    const spent = categoryTotals[b.category] || 0;
    const pct = b.monthlyLimit > 0 ? roundMoney((spent / b.monthlyLimit) * 100) : 0;
    return {
      category: b.category,
      limit: b.monthlyLimit,
      spent,
      utilization: pct,
      status: pct >= 100 ? 'exceeded' : pct >= b.alertThreshold ? 'warning' : 'healthy',
    };
  });

  const discretionaryCats = ['Shopping', 'Dining', 'Entertainment', 'Subscriptions', 'Travel'];
  const discretionarySpend = roundMoney(
    sortedCategories
      .filter((c) => discretionaryCats.includes(c.category))
      .reduce((s, c) => s + c.amount, 0)
  );

  const momChange =
    prevMonthExpenses > 0
      ? roundMoney(((monthExpenses - prevMonthExpenses) / prevMonthExpenses) * 100)
      : 0;

  return {
    totalBalance,
    accountCount: accounts.length,
    monthIncome,
    monthExpenses,
    prevMonthExpenses,
    momExpenseChangePct: momChange,
    monthlySavings,
    savingsRate,
    discretionarySpend,
    topCategories: sortedCategories,
    highExpenses: highExpenses.slice(0, 5),
    budgetInsights,
  };
}

function generateLocalAIResponse(prompt, snap, userName) {
  const q = prompt.toLowerCase();
  const topCat = snap.topCategories[0];
  const monthLabel = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const firstName = (userName || 'there').split(' ')[0];

  const fmt = (n) =>
    `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (q.includes('summary') || q.includes('overview') || q.includes('report')) {
    const trendNote =
      snap.prevMonthExpenses > 0
        ? `Your spending is ${snap.momExpenseChangePct > 0 ? 'up' : 'down'} ${Math.abs(snap.momExpenseChangePct)}% compared to last month (${fmt(snap.prevMonthExpenses)}).`
        : 'This is your baseline spending month for comparisons.';
    return `Here is your **${monthLabel} Financial Summary**, ${firstName}:\n\n` +
      `• **Total Balance:** ${fmt(snap.totalBalance)} across ${snap.accountCount} account(s)\n` +
      `• **Monthly Income:** ${fmt(snap.monthIncome)}\n` +
      `• **Monthly Expenses:** ${fmt(snap.monthExpenses)}\n` +
      `• **Net Monthly Savings:** ${fmt(snap.monthlySavings)} (${snap.savingsRate}% savings rate)\n` +
      `• **Top Expense Category:** ${topCat ? `${topCat.category} (${fmt(topCat.amount)}, ${topCat.share}%)` : 'No expenses recorded yet'}\n\n` +
      `**Trend:** ${trendNote}\n` +
      `**Recommendation:** ${
        snap.savingsRate >= 20
          ? 'Excellent discipline! Consider routing surplus cash into a Finova High-Yield Savings account to earn passive interest.'
          : 'Try applying the 50/30/20 rule and automating a recurring transfer into savings right after income arrives.'
      }`;
  }

  if (q.includes('unnecessary') || q.includes('waste') || q.includes('cut') || q.includes('overspend')) {
    const discPct = snap.monthExpenses > 0 ? roundMoney((snap.discretionarySpend / snap.monthExpenses) * 100) : 0;
    const overBudgets = snap.budgetInsights.filter((b) => b.status !== 'healthy');
    let msg = `I scanned your ${monthLabel} transactions for **potentially unnecessary or reducible expenses**:\n\n` +
      `• **Discretionary Spending:** ${fmt(snap.discretionarySpend)} (${discPct}% of total expenses)\n`;

    if (snap.highExpenses.length > 0) {
      msg += `\n**Notable Large Discretionary Purchases:**\n` +
        snap.highExpenses.map((e) => `• ${e.description} — **${fmt(e.amount)}** (${e.category})`).join('\n') +
        '\n';
    } else {
      msg += `• Great news: no unusually large discretionary spikes (over $250) were flagged this month.\n`;
    }

    if (overBudgets.length > 0) {
      msg += `\n**Budget Pressure Areas:**\n` +
        overBudgets.map((b) => `• ${b.category}: ${fmt(b.spent)} of ${fmt(b.limit)} (${b.utilization}% used)`).join('\n') +
        '\n';
    }

    const saveEst = roundMoney(snap.discretionarySpend * 0.25);
    msg += `\n**Actionable Tip:** Trimming discretionary spending by just 25% would save you roughly **${fmt(saveEst)}/month** (${fmt(saveEst * 12)}/year).`;
    return msg;
  }

  if (q.includes('save') || q.includes('saving') || q.includes('strategy') || q.includes('invest')) {
    const targetSave = roundMoney(Math.max(snap.monthIncome * 0.2, 200));
    const emergencyFund = roundMoney(Math.max(snap.monthExpenses * 6, 3000));
    const gap = roundMoney(Math.max(0, emergencyFund - snap.totalBalance));
    return `Here are personalized **Saving Strategies** based on your live Finova balances:\n\n` +
      `1. **Target Monthly Savings (20% Rule):** Aim to set aside **${fmt(targetSave)}/month**. You are currently at **${fmt(snap.monthlySavings)}** (${snap.savingsRate}%).\n` +
      `2. **Emergency Fund Benchmark:** 6 months of your current expenses is **${fmt(emergencyFund)}**. ${
        gap === 0
          ? 'Your total balance already exceeds this target!'
          : `You are ${fmt(gap)} away from fully funding it.`
      }\n` +
      `3. **Bucket Your Funds:** Keep bill money in Checking and move excess into a Finova High-Yield Savings account (4.25% APY simulated).\n` +
      `4. **Automate Bill Reviews:** Audit Internet, Mobile, and Subscription charges quarterly — trimming 1–2 recurring plans often frees $40–$90/month.`;
  }

  if (q.includes('budget') || q.includes('recommend') || q.includes('plan')) {
    const baseIncome = snap.monthIncome > 0 ? snap.monthIncome : Math.max(snap.monthExpenses * 1.25, 3000);
    const needs = roundMoney(baseIncome * 0.5);
    const wants = roundMoney(baseIncome * 0.3);
    const savings = roundMoney(baseIncome * 0.2);

    let msg = `Based on ${snap.monthIncome > 0 ? `your ${monthLabel} income of **${fmt(baseIncome)}**` : `an estimated baseline of **${fmt(baseIncome)}/mo**`}, here is your recommended **50/30/20 Budget Plan**:\n\n` +
      `• **Needs (50%) — ${fmt(needs)}:** Rent, Electricity, Water, Internet, Groceries, Education\n` +
      `• **Wants (30%) — ${fmt(wants)}:** Shopping, Dining, Entertainment, Travel\n` +
      `• **Savings & Debt (20%) — ${fmt(savings)}:** Emergency fund & long-term goals\n`;

    if (snap.budgetInsights.length > 0) {
      msg += `\n**Your Active Finova Budgets:**\n` +
        snap.budgetInsights
          .map(
            (b) =>
              `• **${b.category}:** ${fmt(b.spent)} / ${fmt(b.limit)} (${b.utilization}% — ${b.status.toUpperCase()})`
          )
          .join('\n');
    } else {
      msg += `\nVisit the **Budgets** page to create category caps and get automatic alerts when spending crosses 80%.`;
    }
    return msg;
  }

  if (q.includes('spend') || q.includes('analyze') || q.includes('category') || q.includes('breakdown')) {
    if (snap.topCategories.length === 0) {
      return `You don't have any outgoing expenses recorded for ${monthLabel} yet. Once you send transfers or pay bills, I'll break down your spending by category right here!`;
    }
    return `Here is your **${monthLabel} Spending Analysis** (Total: **${fmt(snap.monthExpenses)}**):\n\n` +
      snap.topCategories
        .slice(0, 6)
        .map((c, idx) => `${idx + 1}. **${c.category}** — ${fmt(c.amount)} (${c.share}% of spending)`)
        .join('\n') +
      `\n\nYour largest category is **${topCat.category}**. ${
        topCat.share > 45
          ? 'Since it represents over 45% of your spending, look for fixed-cost savings or budget caps there.'
          : 'Your spending is reasonably balanced across categories.'
      }`;
  }

  if (q.includes('credit') || q.includes('score') || q.includes('loan') || q.includes('interest')) {
    return `Great finance question! Here are the core principles to keep in mind:\n\n` +
      `• **Credit Utilization:** Keep card usage under 30% of your limit (under 10% is ideal).\n` +
      `• **On-Time Payments:** Payment history is the single largest factor (~35%) in most credit scoring models.\n` +
      `• **Emergency Cushion:** Keeping **${fmt(Math.max(snap.monthExpenses * 3, 2000))}** liquid reduces reliance on high-APR debt.\n\n` +
      `Right now your total Finova balance is **${fmt(snap.totalBalance)}** with a **${snap.savingsRate}%** monthly savings rate.`;
  }

  return `Hi ${firstName}! Based on your live Finova data (**${fmt(snap.totalBalance)}** total balance, **${fmt(snap.monthIncome)}** income, **${fmt(snap.monthExpenses)}** expenses this month), here's what I recommend:\n\n` +
    `• Your net cash flow this month is **${fmt(snap.monthlySavings)}** (${snap.savingsRate}% savings rate).\n` +
    (topCat ? `• Top spending category: **${topCat.category}** at **${fmt(topCat.amount)}**.\n` : '') +
    `\nTry asking me:\n` +
    `• *"Give me my monthly financial summary"*\n` +
    `• *"Analyze my spending by category"*\n` +
    `• *"Identify unnecessary expenses"*\n` +
    `• *"Suggest saving strategies"*\n` +
    `• *"Recommend a personalized budget"*`;
}

export async function askAssistant(user, message) {
  const snapshot = await buildFinancialSnapshot(user._id);

  // Optional Gemini API integration when key is configured in server/.env
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const systemContext = `You are Finova AI, a helpful personal banking & finance assistant inside a simulated digital banking platform. Be concise, practical, and reference the user's real metrics below. Never request real bank credentials.\nUser: ${user.name}\nLive Snapshot JSON: ${JSON.stringify(snapshot)}`;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemContext}\n\nQuestion: ${message}` }] }],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) return { reply, snapshot, engine: 'gemini' };
      }
    } catch {
      // Gracefully fall back to built-in analytics engine
    }
  }

  return {
    reply: generateLocalAIResponse(message, snapshot, user.name),
    snapshot,
    engine: 'finova-analytics',
  };
}
