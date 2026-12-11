(function (global) {
  const ns = (global.KeuanganKu = global.KeuanganKu || {});

  function getPeriodBounds(referenceISO = ns.format.toLocalISODate()) {
    const ref = ns.format.parseISODateLocal(referenceISO);

    const day = ref.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const weekStartDate = new Date(ref);
    weekStartDate.setDate(ref.getDate() + diffToMonday);

    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setDate(weekStartDate.getDate() + 6);

    const monthStartDate = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const monthEndDate = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);

    return {
      today: referenceISO,
      weekStart: ns.format.toLocalISODate(weekStartDate),
      weekEnd: ns.format.toLocalISODate(weekEndDate),
      monthStart: ns.format.toLocalISODate(monthStartDate),
      monthEnd: ns.format.toLocalISODate(monthEndDate)
    };
  }

  function filterExpensesByPeriod(expenses, period, referenceISO = ns.format.toLocalISODate()) {
    if (period === 'all') return expenses;
    const bounds = getPeriodBounds(referenceISO);

    if (period === 'daily') {
      return expenses.filter((e) => e.date === bounds.today);
    }
    if (period === 'weekly') {
      return expenses.filter((e) => e.date >= bounds.weekStart && e.date <= bounds.weekEnd);
    }
    if (period === 'monthly') {
      return expenses.filter((e) => e.date >= bounds.monthStart && e.date <= bounds.monthEnd);
    }
    return expenses;
  }

  function summarizeTotals(expenses, referenceISO = ns.format.toLocalISODate()) {
    const bounds = getPeriodBounds(referenceISO);
    let dailyTotal = 0;
    let weeklyTotal = 0;
    let monthlyTotal = 0;
    let allTotal = 0;

    for (const exp of expenses) {
      const amt = Number(exp.amount) || 0;
      allTotal += amt;
      if (exp.date === bounds.today) dailyTotal += amt;
      if (exp.date >= bounds.weekStart && exp.date <= bounds.weekEnd) weeklyTotal += amt;
      if (exp.date >= bounds.monthStart && exp.date <= bounds.monthEnd) monthlyTotal += amt;
    }

    return { dailyTotal, weeklyTotal, monthlyTotal, allTotal };
  }

  function computeImpulsiveBreakdown(expenses) {
    let impulsiveTotal = 0;
    let nonImpulsiveTotal = 0;
    let impulsiveCount = 0;
    let nonImpulsiveCount = 0;

    for (const exp of expenses) {
      const amt = Number(exp.amount) || 0;
      if (exp.isImpulsive) {
        impulsiveTotal += amt;
        impulsiveCount += 1;
      } else {
        nonImpulsiveTotal += amt;
        nonImpulsiveCount += 1;
      }
    }

    const total = impulsiveTotal + nonImpulsiveTotal;
    const impulsivePct = total > 0 ? Math.round((impulsiveTotal / total) * 100) : 0;
    const nonImpulsivePct = total > 0 ? 100 - impulsivePct : 0;

    return {
      impulsiveTotal,
      nonImpulsiveTotal,
      total,
      impulsivePct,
      nonImpulsivePct,
      impulsiveCount,
      nonImpulsiveCount
    };
  }

  function computeCategoryBreakdown(expenses) {
    const CATEGORIES = ns.constants.CATEGORIES;
    const totals = new Map();
    const counts = new Map();

    for (const cat of CATEGORIES) {
      totals.set(cat.id, 0);
      counts.set(cat.id, 0);
    }

    let grandTotal = 0;
    for (const exp of expenses) {
      const key = totals.has(exp.category) ? exp.category : 'Lainnya';
      const amt = Number(exp.amount) || 0;
      totals.set(key, totals.get(key) + amt);
      counts.set(key, counts.get(key) + 1);
      grandTotal += amt;
    }

    return CATEGORIES.map((cat) => {
      const total = totals.get(cat.id) || 0;
      const count = counts.get(cat.id) || 0;
      const percentage = grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0;
      return {
        ...cat,
        total,
        count,
        percentage
      };
    })
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total);
  }

  function computeWishlistProgress(wishlist) {
    const target = Math.max(1, Number(wishlist.targetAmount) || 0);
    const saved = Math.max(0, Number(wishlist.savedAmount) || 0);
    const remaining = Math.max(0, target - saved);
    const rawPct = Math.round((saved / target) * 100);
    const percentage = Math.min(100, rawPct);
    const isCompleted = saved >= target;

    return {
      saved,
      target,
      remaining,
      percentage,
      isCompleted
    };
  }

  ns.analytics = {
    getPeriodBounds,
    filterExpensesByPeriod,
    summarizeTotals,
    computeImpulsiveBreakdown,
    computeCategoryBreakdown,
    computeWishlistProgress
  };
})(window);
