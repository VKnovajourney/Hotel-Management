const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Calculates total nights and stay cost using room.seasonalPricing overrides per night when applicable.
 */
function calculateStayPricing(room, fromDate, toDate) {
    const from = new Date(fromDate);
    const to = new Date(toDate);

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) {
        return { error: "Check-out date must be after check-in date" };
    }

    const totalDays = Math.ceil((to.getTime() - from.getTime()) / MS_PER_DAY);
    const basePrice = Number(room.price) || 0;
    const rules = Array.isArray(room.seasonalPricing) ? room.seasonalPricing : [];

    let totalAmount = 0;
    const appliedRates = [];

    for (let i = 0; i < totalDays; i += 1) {
        const nightTime = from.getTime() + i * MS_PER_DAY;
        const matchingRule = rules.find((rule) => {
            const start = new Date(rule.startDate).getTime();
            const end = new Date(rule.endDate).getTime();
            return !Number.isNaN(start) && !Number.isNaN(end) && nightTime >= start && nightTime < end;
        });

        const nightRate = matchingRule ? Number(matchingRule.pricePerNight) : basePrice;
        totalAmount += nightRate;
        if (matchingRule) {
            appliedRates.push(matchingRule.label);
        }
    }

    return {
        from,
        to,
        totalDays,
        totalAmount,
        seasonalLabels: Array.from(new Set(appliedRates)),
    };
}

module.exports = { calculateStayPricing, MS_PER_DAY };
